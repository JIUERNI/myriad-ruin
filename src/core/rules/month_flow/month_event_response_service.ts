// Source: Myriad_Ruin/src/cards/rules/month_flow/month_event_response_service.gd

import { CardType } from "../../content/card_context_enum";
import { ContentUtils } from "../../content/content_utils";
import { asArray, asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { RngStream } from "../../rng/rng_stream";
import { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import { MonthFlowSupport } from "./month_flow_support";

export class MonthEventResponseService extends MonthFlowSupport {
  static readonly DARK_OVERRIDE = "dark_override";
  static readonly CRISIS_SANITY_PREFIX = "event.sanity_crisis.";
  static readonly CRISIS_EROSION_ID = "event.erosion_crisis.witness";
  static readonly DEFAULT_COLLAPSE_TEXT = "被催眠者眼神空洞，他已不再是他，但事情办成了。";

  override respondMonthEvent(responseId: string, cardInstanceId = ""): Record<string, unknown> {
    if (!this._isReady() || this._runState === null || this._contentDb === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (this._runState.phase !== RunState.PHASE_MONTH_EVENT_RESPONSE) {
      for (const eventState of this._storedMonthEventStates()) {
        if (eventState.consumed) {
          return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
        }
      }
    }
    if (this._runState.phase !== RunState.PHASE_MONTH_EVENT_RESPONSE) {
      return this._failure(MonthFlowSupport.CODE_MONTH_EVENT_NOT_PENDING);
    }
    const rawValue = this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION];
    if (!isPlainObject(rawValue)) {
      return this._failure(MonthFlowSupport.CODE_MONTH_EVENT_NOT_PENDING);
    }
    const resolution = rawValue;
    const events = asArray(resolution.events);
    const index = toInt(resolution.event_index, 0);
    if (index < 0 || index >= events.length || !isPlainObject(events[index])) {
      return this._failure(MonthFlowSupport.CODE_MONTH_EVENT_NOT_PENDING);
    }
    const current = events[index] as Record<string, unknown>;
    if (current.consumed) {
      return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
    }
    const eventId = String(current.event_id ?? "");

    if (
      eventId.startsWith(MonthEventResponseService.CRISIS_SANITY_PREFIX) ||
      eventId === MonthEventResponseService.CRISIS_EROSION_ID
    ) {
      return this._respondCrisisEvent(eventId, responseId, current, events, index, resolution);
    }
    if (responseId === MonthEventResponseService.DARK_OVERRIDE) {
      return this._respondDarkOverride(cardInstanceId, current, events, index, resolution);
    }
    if (!["accept", "decline", "attribute"].includes(responseId)) {
      return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
    }
    const definition = this._contentDb.getEvent(eventId);
    if (
      Object.keys(definition).length === 0 ||
      (responseId === "attribute" && !isPlainObject(definition.attribute_check))
    ) {
      return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
    }
    const acceptCost = asDict(definition.accept_cost);
    const moneyCost = toInt(acceptCost.money, 0);
    const handCostInstanceIds = this._eventHandCostInstances(acceptCost);
    if (responseId !== "decline" && this._runState.money < moneyCost) {
      return this._failure(CardErrorCodes.NOT_ENOUGH_MONEY);
    }
    if (
      responseId !== "decline" &&
      "hand_type" in acceptCost &&
      handCostInstanceIds.length < toInt(acceptCost.count, 0)
    ) {
      return this._failure(CardErrorCodes.NOT_ENOUGH_CONTACTS);
    }

    const eventStart = this._runState.eventLog.size();
    let selectedEffects: unknown[] = [];
    let outcome = "failure";
    const inlineEffects: Record<string, unknown>[] = [];
    let checkResult: Record<string, unknown> = {};
    let checksTrial: RngStream | null = null;

    if (responseId === "accept") {
      selectedEffects = asArray(definition.accept_effects);
      outcome = "success";
    } else if (responseId === "decline") {
      selectedEffects = asArray(definition.decline_effects);
      outcome = "declined";
    } else {
      const sourceRng = this._runState.getRngStream("checks");
      if (sourceRng === null) {
        return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
      }
      checksTrial = new RngStream(this._runState.rootSeed, "checks", sourceRng.toDictionary());
      const checkSpec = this._eventProbabilitySpec(asDict(definition.attribute_check));
      checkResult = this._checkExecutor.resolve(
        checkSpec,
        { attributes: this._runState.attributes, modifiers: [], person_adjustments: {} },
        checksTrial,
      );
      if (!checkResult.valid) {
        return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
      }
      if (checkResult.passed) {
        selectedEffects = asArray(definition.accept_effects);
        outcome = "success";
      } else {
        selectedEffects = asArray(definition.decline_effects);
        outcome = "failure";
        const failedAttribute = String(checkResult.attribute ?? "");
        inlineEffects.push({
          id: "effect.month_event.attribute_check.failure",
          type: "attribute",
          params: { attribute: failedAttribute, amount: -1 },
          when: "always",
        });
      }
    }

    const handCostsToPay = outcome === "success" ? [...handCostInstanceIds] : [];
    const effectsResult = this._applyMonthEventEffects(
      selectedEffects,
      outcome,
      inlineEffects,
      outcome === "success" ? moneyCost : 0,
      handCostsToPay,
    );
    if (!effectsResult.ok) {
      const rejected = this._failure(
        String(effectsResult.code ?? CardErrorCodes.FACTION_POLLUTION_INVALID),
      );
      rejected.events = this._runState.eventLog.getEventsFrom(eventStart);
      return rejected;
    }
    if (outcome === "success") {
      current.accepted_cost_paid = true;
    }
    if (Object.keys(checkResult).length > 0) {
      this._runState.recordEvent("check_resolved", {
        event_id: eventId,
        result: deepClone(checkResult),
      });
    }
    if (checksTrial !== null) {
      this._runState.rngStreams.checks = checksTrial;
    }
    return this._finishMonthEventResponse(
      current,
      events,
      index,
      resolution,
      outcome,
      responseId,
      checkResult,
      this._collectEffects(effectsResult),
      {},
    );
  }

  private _respondDarkOverride(
    cardInstanceId: string,
    current: Record<string, unknown>,
    events: unknown[],
    index: number,
    resolution: Record<string, unknown>,
  ): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (current.dark_inserted) {
      return this._failure(CardErrorCodes.EVENT_DARK_ALREADY_INSERTED);
    }
    const eventId = String(current.event_id ?? "");
    const definition = this._contentDb.getEvent(eventId);
    let targetId = cardInstanceId;
    if (targetId.length === 0) {
      for (const instanceId of this._runState.hand) {
        const candidate = this._runState.getInstance(instanceId);
        const candidateDef =
          candidate !== null ? this._contentDb.getCard(candidate.definitionId) : null;
        if (candidateDef !== null && candidateDef.type === CardType.DARK) {
          targetId = instanceId;
          break;
        }
      }
    }
    if (targetId.length === 0 || !this._runState.isInHand(targetId)) {
      return this._failure(CardErrorCodes.HAND_CARD_NOT_FOUND);
    }
    const instance = this._runState.getInstance(targetId);
    const cardDefinition =
      instance !== null ? this._contentDb.getCard(instance.definitionId) : null;
    if (instance === null || cardDefinition === null || cardDefinition.type !== CardType.DARK) {
      return this._failure(CardErrorCodes.HAND_CARD_NOT_FOUND);
    }
    this._runState.removeFromHand(targetId);
    instance.state = CardInstance.STATE_DESTROYED;
    instance.zone = CardInstance.ZONE_DESTROYED;
    instance.placementTargetId = "";

    const rules = this._runState.ruleConfig;
    const exposureAmount = rules !== null ? rules.darkEventOverrideExposure : 30;
    const exposureView = new ExposureService(this._runState, rules).applyFlat(
      exposureAmount,
      "dark_event_override",
      eventId,
      "on_commit",
      "dark",
    );
    const sanityResult = this._runState.player.applySanity(-1, "dark_event_override");
    const erosionResult = this._runState.player.advanceErosion("dark_event_override");
    this._runState.noteErosionEvidence();
    for (const event of sanityResult.events) {
      this._runState.recordEvent(String(event.kind || "sanity_event"), asDict(event.payload));
    }
    for (const event of erosionResult.events) {
      this._runState.recordEvent(String(event.kind || "erosion_event"), asDict(event.payload));
    }
    let overrideRefs = asArray(definition.dark_override_effects);
    if (overrideRefs.length === 0) {
      overrideRefs = asArray(definition.accept_effects);
    }
    const effectsResult = this._applyMonthEventEffects(overrideRefs, "success", [], 0, []);
    if (!effectsResult.ok) {
      return this._failure(
        String(effectsResult.code ?? MonthFlowSupport.CODE_INVALID_RESPONSE),
      );
    }
    current.dark_inserted = true;
    current.accepted_cost_paid = true;
    if (definition.requires_counterattack) {
      let penaltyFactionId = "";
      for (const deck of this._runState.getFactionDecks()) {
        if (!deck.collapsed) {
          penaltyFactionId = deck.factionId;
          break;
        }
      }
      if (penaltyFactionId.length > 0) {
        this._runState.pendingEffects.push({
          id: `pending.counterattack.${eventId}.${this._runState.month}`,
          source_kind: "dark_event_override",
          source_id: eventId,
          faction_id: penaltyFactionId,
          due_month: this._runState.month + 1,
          effect_refs: ["effect.counterattack.reputation", "effect.counterattack.sanity"],
          consumed: false,
        });
      }
    }
    this._runState.recordEvent("dark_event_overridden", {
      month: this._runState.month,
      event_id: eventId,
      instance_id: targetId,
      exposure: exposureView.total,
      sanity: this._runState.player.sanity(),
      erosion: this._runState.player.erosion(),
    });
    let collapseText = String(definition.dark_collapse_text ?? "");
    if (collapseText.length === 0) {
      collapseText = String(definition.collapse_text ?? "");
    }
    if (collapseText.length === 0) {
      collapseText = String(cardDefinition.metadata.collapse_text ?? "");
    }
    if (collapseText.length === 0) {
      collapseText = MonthEventResponseService.DEFAULT_COLLAPSE_TEXT;
    }
    return this._finishMonthEventResponse(
      current,
      events,
      index,
      resolution,
      "success",
      MonthEventResponseService.DARK_OVERRIDE,
      {},
      this._collectEffects(effectsResult),
      { collapse_text: collapseText },
    );
  }

  private _respondCrisisEvent(
    eventId: string,
    responseId: string,
    current: Record<string, unknown>,
    events: unknown[],
    index: number,
    resolution: Record<string, unknown>,
  ): Record<string, unknown> {
    if (this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    let foldIds = ["accept", "fold_money", "fold_person", "fold_item"];
    const declineIds = ["decline", "crisis_decline", "ignore"];
    if (responseId === "erase") {
      foldIds = ["erase"];
    }
    if (!foldIds.includes(responseId) && !declineIds.includes(responseId)) {
      return this._failure(MonthFlowSupport.CODE_INVALID_RESPONSE);
    }
    let folded = foldIds.includes(responseId);
    const rules = this._runState.ruleConfig;
    if (eventId.startsWith(MonthEventResponseService.CRISIS_SANITY_PREFIX)) {
      if (folded) {
        folded = this._paySanityFoldCost(
          responseId,
          rules !== null ? rules.sanityCrisisFoldMoney : 3,
        );
      }
      if (!folded) {
        this._runState.player.applySanity(-1, "sanity_crisis_no_fold");
      }
      const folds = asArray(resolution.crisis_folds);
      folds.push(folded);
      resolution.crisis_folds = folds;
      const advanced = this._runState.player.advanceSanityCrisis();
      if (advanced.details.finished) {
        let allFolded = true;
        for (const value of folds) {
          if (!value) {
            allFolded = false;
          }
        }
        if (allFolded) {
          this._runState.player.forceSanity(5, -1);
        }
        delete resolution.crisis_folds;
        this._runState.recordEvent("sanity_crisis_resolved", {
          month: this._runState.month,
          all_folded: allFolded,
          sanity: this._runState.player.sanity(),
        });
      }
      this._runState.recordEvent("sanity_crisis_step_resolved", {
        month: this._runState.month,
        event_id: eventId,
        folded,
        step: toInt(advanced.details.step, 0),
      });
    } else {
      const choice =
        responseId === "erase" ? "erase" : folded ? "acknowledge" : "ignore";
      if (choice === "erase") {
        const eraseCost = rules !== null ? rules.erosionCrisisEraseCost : 5;
        if (!this._runState.player.canAfford(eraseCost)) {
          return this._failure(CardErrorCodes.NOT_ENOUGH_MONEY);
        }
        this._runState.player.spendMoney(eraseCost, "erosion_crisis_erase");
        this._runState.player.forceErosion(3, this._runState.player.erosionCrisisCount());
        this._runState.player.applyAttribute("reputation", -2);
      } else if (choice === "acknowledge") {
        this._exposureService.applyFlat(
          10,
          "erosion_crisis_acknowledge",
          "erosion",
          "on_commit",
          "erosion",
        );
      } else {
        this._runState.player.applyAttribute("physique", -3);
        this._runState.player.applyAttribute("intelligence", -1);
        this._runState.player.lockErosion();
      }
      this._runState.recordEvent("erosion_crisis_resolved", {
        month: this._runState.month,
        choice,
        count: this._runState.player.erosionCrisisCount(),
        erosion: this._runState.player.erosion(),
        erosion_locked: this._runState.player.erosionLocked(),
      });
    }
    return this._finishMonthEventResponse(
      current,
      events,
      index,
      resolution,
      folded ? "success" : "declined",
      responseId,
      {},
      [],
      { crisis_event: eventId, folded },
    );
  }

  private _paySanityFoldCost(responseId: string, moneyCost: number): boolean {
    if (this._runState === null) return false;
    if (responseId === "fold_person") {
      return this._consumeCrisisCard(CardType.PERSON, "sanity_crisis_fold_person");
    }
    if (responseId === "fold_item") {
      return this._consumeCrisisCard(CardType.ITEM, "sanity_crisis_fold_item");
    }
    if (this._runState.player.canAfford(moneyCost)) {
      this._runState.player.spendMoney(moneyCost, "sanity_crisis_fold");
      return true;
    }
    return false;
  }

  private _consumeCrisisCard(cardType: number, reason: string): boolean {
    if (this._runState === null || this._contentDb === null) return false;
    for (const rawId of [...this._runState.hand]) {
      const instanceId = String(rawId);
      const instance = this._runState.getInstance(instanceId);
      if (instance === null) {
        continue;
      }
      const definition = this._contentDb.getCard(instance.definitionId);
      if (definition === null || definition.type !== cardType) {
        continue;
      }
      this._runState.removeFromHand(instanceId);
      instance.state = CardInstance.STATE_DESTROYED;
      instance.zone = CardInstance.ZONE_DESTROYED;
      instance.placementTargetId = "";
      if (cardType === CardType.ITEM) {
        this._runState.items.remove(instanceId);
      }
      this._runState.recordEvent("sanity_crisis_fold_paid", {
        resource: ContentUtils.cardTypeToString(cardType),
        instance_id: instanceId,
        reason,
      });
      return true;
    }
    return false;
  }

  private _collectEffects(effectsResult: Record<string, unknown>): Record<string, unknown>[] {
    const applied: Record<string, unknown>[] = [];
    for (const key of ["effects", "inline_effects"]) {
      for (const effectValue of asArray(effectsResult[key])) {
        if (isPlainObject(effectValue)) {
          applied.push(deepClone(effectValue));
        }
      }
    }
    return applied;
  }

  private _finishMonthEventResponse(
    current: Record<string, unknown>,
    events: unknown[],
    index: number,
    resolution: Record<string, unknown>,
    outcome: string,
    responseId: string,
    checkResult: Record<string, unknown>,
    appliedEffects: Record<string, unknown>[],
    extra: Record<string, unknown>,
  ): Record<string, unknown> {
    if (this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    current.option_taken = responseId;
    current.consumed = true;
    events[index] = current;
    resolution.events = events;
    this._runState.flow.setMonthEndResolution(resolution);
    this._runState.flow.setMonthEvents(events);
    this._runState.recordEvent("month_event_responded", {
      month: toInt(resolution.month, this._runState.month),
      event_id: String(current.event_id ?? ""),
      response_id: responseId,
      outcome,
      check: deepClone(checkResult),
    });
    const responded = asArray(resolution.responded);
    responded.push(responseId);
    resolution.responded = responded;
    resolution.event_index = index + 1;
    this._runState.flow.setMonthEndResolution(resolution);
    this._runState.advanceRevision();
    let result: Record<string, unknown>;
    if (this._allMonthEventInstancesConsumed(events)) {
      result = this._closeMonthEvents(toInt(resolution.month, this._runState.month));
    } else {
      const nextEvent = events[index + 1];
      result = {
        ok: true,
        month: this._runState.month,
        phase: this._runState.phase,
        event_pending: true,
        next_event_id: isPlainObject(nextEvent) ? String(nextEvent.event_id ?? "") : "",
      };
    }
    result.event_outcome = outcome;
    result.event_id = String(current.event_id ?? "");
    result.check = deepClone(checkResult);
    result.option_taken = responseId;
    result.effects = deepClone(appliedEffects);
    result.effect_texts = this._eventEffectResultTexts(appliedEffects);
    for (const [key, val] of Object.entries(extra)) {
      result[key] = val;
    }
    return result;
  }
}
