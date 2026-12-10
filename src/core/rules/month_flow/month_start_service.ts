// Source: Myriad_Ruin/src/cards/rules/month_flow/month_start_service.gd

import { CardType } from "../../content/card_context_enum";
import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { FactionDeckEntry } from "../../state/faction_deck_entry";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { InterestService } from "../economy/interest_service";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import { FactionAftermathService } from "../faction/faction_aftermath_service";
import { FactionStanceService } from "../faction/faction_stance_service";
import { RankService } from "../rank/rank_service";
import { StageService } from "../stage/stage_service";
import { FlawService } from "../vision/flaw_service";
import { VisionService } from "../vision/vision_service";
import { MonthFlowSupport } from "./month_flow_support";

export class MonthStartService extends MonthFlowSupport {
  override beginFirstMonth(): Record<string, unknown> {
    if (!this._isReady() || this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (this._hasDarkResolutionRecovery()) {
      return this._retryDarkResolutionRecovery();
    }
    if (this._runState.month !== 1 || this._runState.phase !== RunState.PHASE_PLACEMENT) {
      return this._failure(MonthFlowSupport.CODE_WRONG_PHASE);
    }
    if ("begun_month" in this._getFlowState()) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_ALREADY_BEGUN);
    }
    return this._beginFactionMonth();
  }

  override beginMonth(): Record<string, unknown> {
    if (!this._isReady() || this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (this._hasDarkResolutionRecovery()) {
      return this._retryDarkResolutionRecovery();
    }
    if (this._runState.phase === RunState.PHASE_MONTH_REPORT) {
      const advanceResult = this._advanceAfterMonthReport();
      if (!advanceResult.ok) {
        return advanceResult;
      }
    } else if (
      this._runState.month <= 1 ||
      this._runState.phase !== RunState.PHASE_MONTH_START
    ) {
      return this._failure(MonthFlowSupport.CODE_WRONG_PHASE);
    }
    if ("begun_month" in this._getFlowState()) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_ALREADY_BEGUN);
    }
    return this._beginFactionMonth();
  }

  override _advanceAfterMonthReport(): Record<string, unknown> {
    if (
      this._runState === null ||
      this._contentDb === null ||
      this._actionDeckService === null
    ) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    const factionIds = this._eligibleFactionIds();
    if (factionIds.length === 0) {
      return this._failure(MonthFlowSupport.CODE_NO_ELIGIBLE_FACTIONS);
    }
    if (this._contentDb.getCardsByType(CardType.ACTION).length === 0) {
      return this._failure(MonthFlowSupport.CODE_ACTION_CONTENT_PENDING);
    }
    const drawCount = this._configuredActionDrawCount();
    const handLimit =
      this._runState.ruleConfig !== null ? this._runState.ruleConfig.actionCardHandLimit : 0;
    if (handLimit > 0 && drawCount > handLimit) {
      return this._failure(CardErrorCodes.HAND_LIMIT_REACHED);
    }
    const preflight = this._preflightBatches(factionIds, this._runState.month + 1);
    if (!preflight.ok) {
      return this._failure(String(preflight.code ?? CardErrorCodes.FACTION_DECK_EMPTY));
    }
    this._runState.month += 1;
    this._runState.worldStage = StageService.evaluate(this._runState, this._runState.month);
    new InterestService(this._runState).onMonthStart(this._runState.month);
    if (this._runState.worldStage === StageService.LATE) {
      const drain =
        this._runState.ruleConfig !== null ? this._runState.ruleConfig.sanityLatePhaseDrain : 1;
      if (drain > 0) {
        const sanityResult = this._runState.player.applySanity(-drain, "late_phase");
        for (const event of sanityResult.events) {
          this._runState.recordEvent(String(event.kind || "sanity_event"), {
            payload: deepClone(asDict(event.payload)),
            month: this._runState.month,
          });
        }
        this._runState.recordEvent("sanity_late_phase_drain", {
          month: this._runState.month,
          amount: drain,
          sanity: this._runState.player.sanity(),
        });
      }
    }
    new VisionService(this._runState, this._runState.ruleConfig).advanceMonth(
      this._runState.month,
    );
    this._runState.resetMonthCounters();

    // D-08 fix: wire rules.json exposure_monthly_decay_without_dark when enabled.
    if (
      this._portOptions.enableExposureMonthlyDecayFix &&
      this._runState.monthsWithoutDark > 0
    ) {
      const decay =
        this._runState.ruleConfig !== null
          ? this._runState.ruleConfig.exposureMonthlyDecayWithoutDark
          : new RuleConfig().exposureMonthlyDecayWithoutDark;
      if (decay > 0 && this._runState.exposure.total > 0) {
        const decayView = this._exposureService.applyFlat(
          -decay,
          "monthly_decay",
          "no_dark_month",
          "month_start",
          "decay",
        );
        this._runState.recordEvent("exposure_applied", {
          amount: -decay,
          total: decayView.total,
          month_delta: decayView.monthDelta,
          source_id: "monthly_decay",
          faction_id: "",
          timing: "month_start",
        });
      }
    }

    new FactionAftermathService(this._runState).resolveMonthStart(this._exposureService);
    new FactionStanceService(this._runState).recoverNeutral();

    const expired = this._runState.persons.tickMonth(this._runState.month);
    for (const personId of expired) {
      this._runState.recordEvent("person_expired", {
        person_id: personId,
        month: this._runState.month,
      });
    }
    for (const factionId of this._runState.industry.tickMonth()) {
      const deck = this._runState.getFactionDeck(factionId);
      if (deck !== null && !deck.collapsed) {
        const amount =
          this._runState.ruleConfig !== null
            ? this._runState.ruleConfig.factionPowerIndustryPerMonth
            : 3;
        deck.condition.applyPower(amount, "industry", this._runState.month);
        const income =
          this._runState.ruleConfig !== null
            ? this._runState.ruleConfig.industryIncomeMoneyPerMonth
            : 3;
        if (income > 0) {
          this._runState.player.earnMoney(income, "industry_income");
        }
      }
    }

    delete this._runState.flags[FlowState.KEY_MONTH_EVENTS];
    delete this._runState.flags[FlowState.KEY_MONTH_EVENT_GENERATION_MONTH];
    this._runState.setPhase(RunState.PHASE_MONTH_START);
    this._actionDeckService.startActionDeck(this._runState);
    const drawnActions = this._actionDeckService.drawToHand(this._runState, drawCount);
    delete this._runState.flags[FlowState.KEY_MONTH_FLOW];
    delete this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION];
    const drawnIds: string[] = [];
    for (const instance of drawnActions) {
      drawnIds.push(instance.instanceId);
    }
    this._runState.recordEvent("action_cards_drawn", {
      month: this._runState.month,
      count: drawnActions.length,
      instance_ids: drawnIds,
    });
    return {
      ok: true,
      month: this._runState.month,
      action_cards_drawn: drawnActions.length,
    };
  }

  override _beginFactionMonth(): Record<string, unknown> {
    if (this._runState === null || this._factionDeckService === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    const factionIds = this._eligibleFactionIds();
    if (factionIds.length === 0) {
      return this._failure(MonthFlowSupport.CODE_NO_ELIGIBLE_FACTIONS);
    }
    const preflight = this._preflightBatches(factionIds);
    if (!preflight.ok) {
      const rejected = this._failure(String(preflight.code ?? CardErrorCodes.FACTION_DECK_EMPTY));
      rejected.stage = String(preflight.stage ?? "batch_preflight");
      return rejected;
    }

    const eventStart = this._runState.eventLog.size();
    this._grantMonthlyFlaw(factionIds);
    const pendingEffectResult = this._consumeDueFaceUpEffects(
      this._runState,
      this._runState.month,
      this._effectResolver,
      this._factionDeckService,
      this._handService,
      this._exposureService,
    );
    if (!pendingEffectResult.ok) {
      return this._failure(
        String(pendingEffectResult.code ?? "FACE_UP_EFFECT_BLOCKED"),
      );
    }
    this._resolvePendingDarkSeeds();
    const publicReveals: Record<string, unknown>[] = [];
    for (const factionId of factionIds) {
      const liveFaction = this._runState.getFactionDeck(factionId);
      if (liveFaction === null || liveFaction.collapsed) {
        continue;
      }
      if (
        toInt(this._runState.flags[`${FlowState.PREFIX_NO_DRAW_MONTH}${factionId}`], -1) ===
        this._runState.month
      ) {
        this._runState.recordEvent("faction_month_draw_skipped", {
          faction_id: factionId,
          month: this._runState.month,
        });
        continue;
      }
      const batch = this._factionDeckService.drawMonthBatch(factionId);
      if (!batch.ok) {
        return this._failure(String(batch.code ?? CardErrorCodes.FACTION_DECK_EMPTY));
      }
      const publicEntry = batch.public_entry;
      if (publicEntry instanceof FactionDeckEntry && this._isFactionPublic(factionId)) {
        publicReveals.push({
          faction_id: factionId,
          card_id: publicEntry.cardId,
        });
      }
    }
    const detonationResult = this._resolvePendingDetonations(false);
    if (!detonationResult.ok) {
      const recovery: Record<string, unknown> = {
        month: this._runState.month,
        faction_ids: [...factionIds],
        public_reveals: deepClone(publicReveals),
      };
      this._runState.flow.setDarkRecovery(recovery);
      this._runState.setPhase(RunState.PHASE_RESOLUTION);
      this._runState.advanceRevision();
      return {
        ok: false,
        code: String(detonationResult.code ?? "DARK_DETONATION_BLOCKED"),
        stage: "dark_resolution_commit",
        recovery_pending: true,
        events: this._runState.eventLog.getEventsFrom(eventStart),
      };
    }
    return this._completeFactionMonth(
      factionIds,
      publicReveals,
      toInt(detonationResult.processed, 0),
    );
  }

  private _recordMonthStartSnapshot(): void {
    if (this._runState === null) return;
    this._runState.flags[FlowState.KEY_MONTH_START_SNAPSHOT] = {
      month: this._runState.month,
      money: this._runState.money,
      attributes: deepClone(this._runState.attributes),
      exposure: this._runState.exposure.total,
      sanity: this._runState.player.sanity(),
    };
  }

  override _completeFactionMonth(
    factionIds: string[],
    publicReveals: Record<string, unknown>[],
    detonationsProcessed: number,
  ): Record<string, unknown> {
    if (this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    const pendingFaceUps: Record<string, unknown>[] = [];
    for (const factionId of factionIds) {
      const deck = this._runState.getFactionDeck(factionId);
      if (deck === null || deck.faceUp === null) {
        continue;
      }
      pendingFaceUps.push({
        faction_id: factionId,
        card_id: deck.faceUp.cardId,
        resolved: false,
      });
    }
    new RankService(this._runState, this._contentDb).publishInternalIntel(factionIds);
    const publicFactionIds: string[] = [];
    for (const factionId of factionIds) {
      if (this._isFactionPublic(factionId)) {
        publicFactionIds.push(factionId);
      }
    }
    const flowState: Record<string, unknown> = {
      begun_month: this._runState.month,
      eligible_factions: [...factionIds],
      factions_completed: [...publicFactionIds],
      batches_complete: true,
      public_reveals: deepClone(publicReveals),
      pending_face_ups: pendingFaceUps,
    };
    this._runState.flow.setMonthFlow(flowState);
    this._runState.setPhase(RunState.PHASE_PLACEMENT);
    this._runState.advanceRevision();
    this._runState.recordEvent("month_faction_batches_completed", {
      month: this._runState.month,
      faction_ids: [...publicFactionIds],
      public_reveal_count: publicReveals.length,
      dark_detonations_processed: detonationsProcessed,
    });
    delete this._runState.flags[FlowState.KEY_DARK_RECOVERY];
    this._recordMonthStartSnapshot();
    return {
      ok: true,
      month: this._runState.month,
      phase: this._runState.phase,
      faction_ids: [...publicFactionIds],
      public_reveals: deepClone(publicReveals),
      dark_detonations_processed: detonationsProcessed,
      content_readiness: this.getContentReadiness(),
      pending_hooks: [],
      step_status: this._stepStatus(publicReveals.length),
    };
  }

  override _resolvePendingDarkSeeds(): void {
    if (this._runState === null) return;
    const prefix = FlowState.PREFIX_PENDING_DARK_SEED;
    const seedFlags = Object.keys(this._runState.flags);
    const exposureService = new ExposureService(this._runState, this._runState.ruleConfig);
    for (const flagKey of seedFlags) {
      if (!flagKey.startsWith(prefix)) {
        continue;
      }
      const seedValue = this._runState.flags[flagKey];
      if (!isPlainObject(seedValue)) {
        delete this._runState.flags[flagKey];
        continue;
      }
      const detonatedMonth = toInt(seedValue.detonated_month, -1);
      if (detonatedMonth < 0 || this._runState.month - detonatedMonth < 3) {
        continue;
      }
      const factionId = flagKey.slice(prefix.length);
      const state = this._runState.getFactionDeck(factionId);
      if (state !== null && !state.collapsed) {
        const exposureView = exposureService.apply(
          10,
          "dark_seed",
          factionId,
          "delayed",
          "dark",
        );
        this._runState.recordEvent("exposure_applied", {
          amount: 10,
          total: exposureView.total,
          month_delta: exposureView.monthDelta,
          source_id: "dark_seed",
          faction_id: factionId,
          timing: "delayed",
        });
        this._runState.recordEvent("dark_seed_exposure_applied", {
          faction_id: factionId,
          detonated_month: detonatedMonth,
          month: this._runState.month,
          amount: 10,
        });
      } else {
        this._runState.recordEvent("dark_seed_expired_collapsed", {
          faction_id: factionId,
          detonated_month: detonatedMonth,
          month: this._runState.month,
        });
      }
      delete this._runState.flags[flagKey];
    }
  }

  /** 每个月的开头，白送一条破绽：三家轮转，凑满三条该势力就会现形。 */
  private _grantMonthlyFlaw(factionIds: string[]): void {
    if (this._runState === null || !this._runState.vision) return;
    const open = factionIds.filter((id) => {
      if (!FlawService.hasFaction(id)) return false;
      return !this._runState!.vision!.hasAllFlaws(id);
    });
    if (open.length === 0) return;
    const index = Math.max(0, this._runState.month - 1) % open.length;
    const factionId = open[index]!;
    const result = new FlawService(this._runState).collect(factionId);
    if (result && result.ok === false) return;
  }
}
