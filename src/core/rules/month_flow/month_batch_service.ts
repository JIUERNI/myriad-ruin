// Source: Myriad_Ruin/src/cards/rules/month_flow/month_batch_service.gd

import { deepClone, isPlainObject, toInt } from "../../gdcompat";
import { FlowState } from "../../state/flow_state";
import type { RunState } from "../../state/run_state";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import { DarkCardRulesService } from "../faction/dark_card_rules_service";
import { FactionDeckService } from "../faction/faction_deck_service";
import { HandService } from "../hand_service";
import { EffectResolver } from "../resolution/effect_resolver";
import { MonthFlowSupport } from "./month_flow_support";

export class MonthBatchService extends MonthFlowSupport {
  override _consumeDueFaceUpEffects(
    state: RunState | null,
    targetMonth: number,
    effectResolver: EffectResolver | null,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    if (
      state === null ||
      effectResolver === null ||
      factionService === null ||
      this._contentDb === null
    ) {
      return { ok: false, code: "FACE_UP_EFFECT_DEPENDENCY_UNAVAILABLE" };
    }
    for (const pendingEffect of state.pendingEffects) {
      if (pendingEffect.consumed || toInt(pendingEffect.due_month, 0) > targetMonth) {
        continue;
      }
      const effectId = String(pendingEffect.id ?? "");
      const factionId = String(pendingEffect.faction_id ?? "");
      const factionState = state.getFactionDeck(factionId);
      if (effectId.length === 0 || factionState === null) {
        return { ok: false, code: "FACE_UP_EFFECT_INVALID_TARGET" };
      }
      if (factionState.collapsed) {
        const skipped = state.consumePendingEffect(effectId);
        if (skipped.changed) {
          state.recordEvent("face_up_effect_skipped", {
            id: effectId,
            source_id: String(pendingEffect.source_id ?? ""),
            faction_id: factionId,
            due_month: toInt(pendingEffect.due_month, 0),
            reason: "faction_collapsed",
          });
        }
        continue;
      }
      const rawRefs = pendingEffect.effect_refs;
      if (!Array.isArray(rawRefs)) {
        return { ok: false, code: "FACE_UP_EFFECT_INVALID_REFERENCES" };
      }
      const effectRefs: string[] = [];
      for (const rawRef of rawRefs) {
        if (typeof rawRef !== "string" || rawRef.length === 0) {
          return { ok: false, code: "FACE_UP_EFFECT_INVALID_REFERENCES" };
        }
        effectRefs.push(rawRef);
      }
      const context: Record<string, unknown> = {
        run_state: state,
        content_db: this._contentDb,
        faction_deck_service: factionService,
        hand_service: handService,
        exposure_service: exposureService,
        faction_id: factionId,
        month: targetMonth,
      };
      const results = effectResolver.resolve(effectRefs, context, "success");
      for (const result of results) {
        if (!result.applied) {
          return {
            ok: false,
            code: String(result.reason ?? "FACE_UP_EFFECT_APPLY_FAILED"),
          };
        }
      }
      const consumed = state.consumePendingEffect(effectId);
      if (!consumed.ok) {
        return { ok: false, code: "FACE_UP_EFFECT_NOT_FOUND" };
      }
      if (!consumed.changed) {
        continue;
      }
      const sourceId = String(pendingEffect.source_id ?? "");
      const card = this._contentDb.getCard(sourceId);
      state.recordEvent("face_up_effect_applied", {
        id: effectId,
        source_kind: String(pendingEffect.source_kind ?? "face_up"),
        source_id: sourceId,
        card_name:
          card !== null ? String(card.metadata.display_name ?? card.titleKey) : sourceId,
        faction_id: factionId,
        due_month: toInt(pendingEffect.due_month, 0),
        applied_month: targetMonth,
        effect_refs: [...effectRefs],
        effects: deepClone(results),
      });
    }
    return { ok: true };
  }

  override _preflightBatches(factionIds: string[], batchMonth = -1): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) {
      return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED, stage: "batch_preflight" };
    }
    const probeState = this._runState.snapshotForPreflight();
    if (batchMonth > 0) {
      probeState.month = batchMonth;
    }
    const probeService = new FactionDeckService(this._contentDb, probeState);
    const probeHandService = new HandService(probeState, this._contentDb);
    const probeExposureService = new ExposureService(probeState, probeState.ruleConfig);
    const probeEffectResolver = new EffectResolver(this._contentDb, probeService);
    const pendingEffectPreflight = this._consumeDueFaceUpEffects(
      probeState,
      probeState.month,
      probeEffectResolver,
      probeService,
      probeHandService,
      probeExposureService,
    );
    if (!pendingEffectPreflight.ok) {
      return {
        ok: false,
        code: String(pendingEffectPreflight.code ?? "FACE_UP_EFFECT_BLOCKED"),
        stage: "face_up_effect_preflight",
      };
    }
    for (const factionId of factionIds) {
      const probeFaction = probeState.getFactionDeck(factionId);
      if (probeFaction === null || probeFaction.collapsed) {
        continue;
      }
      const probeBatch = probeService.drawMonthBatch(factionId);
      if (!probeBatch.ok) {
        return {
          ok: false,
          code: String(probeBatch.code ?? CardErrorCodes.FACTION_DECK_EMPTY),
          stage: "batch_preflight",
        };
      }
    }
    let hasPendingDetonations = false;
    for (const pendingEvent of probeState.pendingDarkDetonations) {
      if (!pendingEvent.consumed) {
        hasPendingDetonations = true;
        break;
      }
    }
    if (hasPendingDetonations) {
      if (this._darkCardRulesService === null) {
        return {
          ok: false,
          code: "DARK_RULES_SERVICE_UNAVAILABLE",
          stage: "dark_preflight",
        };
      }
      const probeExposure = new ExposureService(probeState, this._contentDb.getRuleConfig());
      const probeDarkRules = new DarkCardRulesService(
        this._contentDb,
        probeState,
        null,
        probeService,
        probeExposure,
      );
      const probeResolution = probeDarkRules.resolvePendingDetonations(false);
      if (!probeResolution.ok) {
        return {
          ok: false,
          code: String(probeResolution.code ?? "DARK_DETONATION_BLOCKED"),
          stage: "dark_preflight",
        };
      }
    }
    return { ok: true };
  }

  override _resolvePendingDetonations(advanceRevision: boolean): Record<string, unknown> {
    if (this._runState === null) {
      return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED, processed: 0 };
    }
    if (this._darkCardRulesService === null) {
      for (const pendingEvent of this._runState.pendingDarkDetonations) {
        if (!pendingEvent.consumed) {
          return { ok: false, code: "DARK_RULES_SERVICE_UNAVAILABLE", processed: 0 };
        }
      }
      return { ok: true, processed: 0 };
    }
    return this._darkCardRulesService.resolvePendingDetonations(advanceRevision);
  }

  override _retryDarkResolutionRecovery(): Record<string, unknown> {
    if (this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    const recoveryValue = this._runState.flags[FlowState.KEY_DARK_RECOVERY];
    if (!isPlainObject(recoveryValue)) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_NOT_BEGUN);
    }
    if (toInt(recoveryValue.month, -1) !== this._runState.month) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_NOT_BEGUN);
    }
    const eventStart = this._runState.eventLog.size();
    const resolution = this._resolvePendingDetonations(false);
    if (!resolution.ok) {
      const blocked = this._failure(String(resolution.code ?? "DARK_DETONATION_BLOCKED"));
      blocked.stage = "dark_resolution_retry";
      blocked.recovery_pending = true;
      blocked.events = this._runState.eventLog.getEventsFrom(eventStart);
      return blocked;
    }
    const factionIds: string[] = [];
    if (Array.isArray(recoveryValue.faction_ids)) {
      for (const factionId of recoveryValue.faction_ids) {
        factionIds.push(String(factionId));
      }
    }
    const publicReveals: Record<string, unknown>[] = [];
    if (Array.isArray(recoveryValue.public_reveals)) {
      for (const reveal of recoveryValue.public_reveals) {
        if (isPlainObject(reveal)) {
          publicReveals.push(deepClone(reveal));
        }
      }
    }
    return this._completeFactionMonth(
      factionIds,
      publicReveals,
      toInt(resolution.processed, 0),
    );
  }

  override _hasDarkResolutionRecovery(): boolean {
    if (this._runState === null) {
      return false;
    }
    const recoveryValue = this._runState.flags[FlowState.KEY_DARK_RECOVERY];
    return isPlainObject(recoveryValue) && Object.keys(recoveryValue).length > 0;
  }
}
