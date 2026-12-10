// Source: Myriad_Ruin/src/cards/rules/month_flow/month_event_service.gd

import { CardType } from "../../content/card_context_enum";
import { asArray, asDict, deepClone, isPlainObject, maxi, mini, toInt } from "../../gdcompat";
import { RngStream } from "../../rng/rng_stream";
import { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { ConditionEvaluator } from "../conditions/condition_evaluator";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import { FactionDeckService } from "../faction/faction_deck_service";
import { HandService } from "../hand_service";
import { EffectResolver } from "../resolution/effect_resolver";
import { MonthFlowSupport } from "./month_flow_support";

export class MonthEventService extends MonthFlowSupport {
  override _generateMonthEvents(): Record<string, unknown>[] {
    if (this._runState === null || this._contentDb === null) {
      return [];
    }
    const stored = this._storedMonthEventStates();
    if (
      toInt(this._runState.flags[FlowState.KEY_MONTH_EVENT_GENERATION_MONTH], -1) ===
      this._runState.month
    ) {
      return stored;
    }
    if (stored.length > 0) {
      this._runState.flow.setMonthEvents(stored);
      this._runState.flow.setMonthEventGenerationMonth(this._runState.month);
      return stored;
    }
    const candidates: Record<string, unknown>[] = [];
    let totalWeight = 0;
    for (const definition of this._contentDb.getEvents()) {
      const weight = toInt(definition.per_month_weight, 0);
      if (weight <= 0 || !this._eventTriggerMatches(definition)) {
        continue;
      }
      if (
        definition.one_shot &&
        this._runState.flow.hasSeenEvent(String(definition.id ?? ""))
      ) {
        continue;
      }
      candidates.push(definition);
      totalWeight += weight;
    }
    const generated: Record<string, unknown>[] = [];
    const maxEvents = mini(
      maxi(this._runState.ruleConfig !== null ? this._runState.ruleConfig.eventsPerMonth : 2, 0),
      candidates.length,
    );
    if (totalWeight > 0 && maxEvents > 0) {
      let eventsRng = this._runState.getRngStream("events");
      if (eventsRng === null) {
        eventsRng = new RngStream(this._runState.rootSeed, "events");
        this._runState.rngStreams.events = eventsRng;
      }
      const eventCount = eventsRng.randiRange(0, maxEvents);
      for (let drawIndex = 0; drawIndex < eventCount; drawIndex++) {
        let remainingWeight = 0;
        for (const definition of candidates) {
          remainingWeight += toInt(definition.per_month_weight, 0);
        }
        if (remainingWeight <= 0) {
          break;
        }
        const weightedRoll = eventsRng.randiRange(1, remainingWeight);
        let cumulativeWeight = 0;
        let selectedIndex = -1;
        for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
          const candidate = candidates[candidateIndex];
          cumulativeWeight += toInt(candidate?.per_month_weight, 0);
          if (weightedRoll <= cumulativeWeight) {
            selectedIndex = candidateIndex;
            break;
          }
        }
        if (selectedIndex < 0) {
          break;
        }
        const [selected] = candidates.splice(selectedIndex, 1);
        const selectedId = String(selected?.id ?? "");
        generated.push({
          event_id: selectedId,
          option_taken: "",
          accepted_cost_paid: false,
          consumed: false,
        });
        if (selected?.one_shot) {
          this._runState.flow.markEventSeen(selectedId);
        }
      }
    }
    this._insertCrisisEvents(generated);
    this._runState.flow.setMonthEvents(generated);
    this._runState.flow.setMonthEventGenerationMonth(this._runState.month);
    return generated;
  }

  private _insertCrisisEvents(generated: Record<string, unknown>[]): void {
    if (this._runState === null) return;
    const inserted: Record<string, unknown>[] = [];
    if (this._runState.player.isInSanityCrisis()) {
      const step = maxi(0, this._runState.player.sanityCrisisStep());
      for (let offset = 0; offset < 3 - step; offset++) {
        inserted.push({
          event_id: `event.sanity_crisis.${step + offset + 1}`,
          option_taken: "",
          accepted_cost_paid: false,
          consumed: false,
        });
      }
    }
    const erosionCount = this._runState.player.erosionCrisisCount();
    const seen = toInt(this._runState.flags.crisis_erosion_seen_count, 0);
    if (erosionCount > seen) {
      inserted.push({
        event_id: "event.erosion_crisis.witness",
        option_taken: "",
        accepted_cost_paid: false,
        consumed: false,
      });
      this._runState.flow.setCrisisErosionSeenCount(erosionCount);
    }
    for (let crisisIndex = inserted.length - 1; crisisIndex >= 0; crisisIndex--) {
      const item = inserted[crisisIndex];
      if (item) {
        generated.unshift(item);
      }
    }
  }

  override _eventTriggerMatches(definition: Record<string, unknown>): boolean {
    const triggerValue = definition.trigger;
    if (!isPlainObject(triggerValue)) {
      return false;
    }
    const verdict = new ConditionEvaluator(this._runState).matches(triggerValue);
    return Boolean(verdict.ok);
  }

  override _storedMonthEventStates(): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (this._runState === null || this._contentDb === null) {
      return result;
    }
    const rawValue = this._runState.flags[FlowState.KEY_MONTH_EVENTS];
    if (!Array.isArray(rawValue)) {
      return result;
    }
    for (const rawEvent of rawValue) {
      if (!isPlainObject(rawEvent)) {
        continue;
      }
      const eventId = String(rawEvent.event_id ?? "");
      if (eventId.length === 0 || Object.keys(this._contentDb.getEvent(eventId)).length === 0) {
        continue;
      }
      result.push({
        event_id: eventId,
        option_taken: String(rawEvent.option_taken ?? ""),
        accepted_cost_paid: Boolean(rawEvent.accepted_cost_paid),
        consumed: Boolean(rawEvent.consumed),
      });
    }
    return result;
  }

  override _hasPendingMonthEvent(): boolean {
    if (this._runState === null || this._runState.phase !== RunState.PHASE_MONTH_EVENT_RESPONSE) {
      return false;
    }
    const rawResolution = this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION];
    if (!isPlainObject(rawResolution)) {
      return false;
    }
    const events = asArray(rawResolution.events);
    return !this._allMonthEventInstancesConsumed(events);
  }

  override _applyMonthEventEffects(
    effectRefs: unknown[],
    outcome: string,
    inlineEffects: Record<string, unknown>[],
    moneyCost: number,
    handCostInstanceIds: string[],
  ): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) {
      return { ok: false, code: MonthFlowSupport.CODE_RUN_NOT_STARTED };
    }
    const stringRefs = effectRefs.map((ref) => String(ref));
    const probeState = this._runState.snapshotForPreflight();
    probeState.money -= moneyCost;
    const probeCostResult = this._removeEventHandCostCards(
      probeState,
      handCostInstanceIds,
      "event_cost_preflight",
    );
    if (!probeCostResult.ok) {
      return probeCostResult;
    }
    const probeFactionService = new FactionDeckService(this._contentDb, probeState);
    const probeHandService = new HandService(probeState, this._contentDb);
    const probeExposureService = new ExposureService(probeState, probeState.ruleConfig);
    const probeResolver = new EffectResolver(this._contentDb, probeFactionService);
    const probeContext = this._monthEventEffectContext(
      probeState,
      probeFactionService,
      probeHandService,
      probeExposureService,
    );
    const probeResults = probeResolver.resolve(stringRefs, probeContext, outcome);
    for (const result of probeResults) {
      if (!result.applied) {
        return {
          ok: false,
          code: String(result.reason ?? MonthFlowSupport.CODE_INVALID_RESPONSE),
        };
      }
    }
    for (const inlineEffect of inlineEffects) {
      const inlineResult = probeResolver.resolveInline(inlineEffect, probeContext);
      if (!inlineResult.applied) {
        return {
          ok: false,
          code: String(inlineResult.reason ?? MonthFlowSupport.CODE_INVALID_RESPONSE),
        };
      }
    }

    this._runState.money -= moneyCost;
    const liveCostResult = this._removeEventHandCostCards(
      this._runState,
      handCostInstanceIds,
      "month_event_cost_paid",
    );
    if (!liveCostResult.ok) {
      return liveCostResult;
    }
    const liveContext = this._monthEventEffectContext(
      this._runState,
      this._factionDeckService,
      this._handService,
      this._exposureService,
    );
    const liveResults = this._effectResolver.resolve(stringRefs, liveContext, outcome);
    for (const result of liveResults) {
      if (!result.applied) {
        return {
          ok: false,
          code: String(result.reason ?? MonthFlowSupport.CODE_INVALID_RESPONSE),
        };
      }
    }
    const liveInlineResults: Record<string, unknown>[] = [];
    for (const inlineEffect of inlineEffects) {
      const inlineResult = this._effectResolver.resolveInline(inlineEffect, liveContext);
      if (!inlineResult.applied) {
        return {
          ok: false,
          code: String(inlineResult.reason ?? MonthFlowSupport.CODE_INVALID_RESPONSE),
        };
      }
      liveInlineResults.push(inlineResult);
    }
    return { ok: true, effects: liveResults, inline_effects: liveInlineResults };
  }

  override _removeEventHandCostCards(
    state: RunState,
    instanceIds: string[],
    reason: string,
  ): Record<string, unknown> {
    if (this._contentDb === null) {
      return { ok: false, code: CardErrorCodes.CONTENT_NOT_LOADED };
    }
    for (const instanceId of instanceIds) {
      const instance = state.getInstance(instanceId);
      const definition = instance !== null ? this._contentDb.getCard(instance.definitionId) : null;
      if (
        instance === null ||
        definition === null ||
        definition.type !== CardType.CONTACT ||
        !state.isInHand(instanceId)
      ) {
        return { ok: false, code: CardErrorCodes.NOT_ENOUGH_CONTACTS };
      }
      state.removeFromHand(instanceId);
      instance.state = CardInstance.STATE_DESTROYED;
      instance.zone = CardInstance.ZONE_DESTROYED;
      instance.placementTargetId = "";
      state.recordEvent("month_event_cost_paid", {
        resource: "contact",
        instance_id: instanceId,
        reason,
      });
    }
    return { ok: true };
  }

  override _eventHandCostInstances(acceptCost: Record<string, unknown>): string[] {
    const result: string[] = [];
    if (this._runState === null || this._contentDb === null) {
      return result;
    }
    if (!("hand_type" in acceptCost)) {
      return result;
    }
    if (String(acceptCost.hand_type ?? "") !== "contact") {
      return result;
    }
    const requiredCount = toInt(acceptCost.count, 0);
    if (requiredCount <= 0) {
      return result;
    }
    for (const instanceId of this._runState.hand) {
      const instance = this._runState.getInstance(instanceId);
      if (instance === null) {
        continue;
      }
      const definition = this._contentDb.getCard(instance.definitionId);
      if (definition !== null && definition.type === CardType.CONTACT) {
        result.push(instanceId);
        if (result.length >= requiredCount) {
          break;
        }
      }
    }
    return result;
  }

  override _monthEventEffectContext(
    state: RunState,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    return {
      run_state: state,
      content_db: this._contentDb,
      faction_deck_service: factionService,
      hand_service: handService,
      exposure_service: exposureService,
      month: state.month,
    };
  }

  override _allMonthEventInstancesConsumed(events: unknown[]): boolean {
    for (const rawEvent of events) {
      if (isPlainObject(rawEvent) && !rawEvent.consumed) {
        return false;
      }
    }
    return true;
  }

  private _hasDarkInHand(): boolean {
    if (this._runState === null || this._contentDb === null) {
      return false;
    }
    for (const instanceId of this._runState.hand) {
      const instance = this._runState.getInstance(instanceId);
      if (instance === null) {
        continue;
      }
      const definition = this._contentDb.getCard(instance.definitionId);
      if (definition !== null && definition.type === CardType.DARK) {
        return true;
      }
    }
    return false;
  }

  override _visiblePendingEvents(): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (this._runState === null || this._contentDb === null || !this._hasPendingMonthEvent()) {
      return result;
    }
    const resolution = asDict(this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION]);
    const events = asArray(resolution.events);
    const index = toInt(resolution.event_index, 0);
    let pendingTotal = 0;
    for (let eventIndex = index; eventIndex < events.length; eventIndex++) {
      const item = events[eventIndex];
      if (isPlainObject(item) && !item.consumed) {
        pendingTotal += 1;
      }
    }
    for (let eventIndex = index; eventIndex < events.length; eventIndex++) {
      const eventData = events[eventIndex];
      if (!isPlainObject(eventData) || eventData.consumed) {
        continue;
      }
      const eventId = String(eventData.event_id ?? "");
      const definition = this._contentDb.getEvent(eventId);
      if (Object.keys(definition).length === 0) {
        continue;
      }
      const responses: Record<string, unknown>[] = [];
      const acceptReason = this._eventResponseBlockReason(definition, "accept");
      responses.push({
        response_id: "accept",
        label: this._eventEffectText(
          asArray(definition.accept_effects),
          String(definition.accept_text ?? "接"),
        ),
        enabled: acceptReason.length === 0,
        blocked_reason: acceptReason,
      });
      responses.push({
        response_id: "decline",
        label: this._eventEffectText(
          asArray(definition.decline_effects),
          String(definition.decline_text ?? "不接"),
        ),
        enabled: true,
        blocked_reason: "",
      });
      const attributeCheck = this._dictionaryCopy(definition.attribute_check);
      if (Object.keys(attributeCheck).length > 0) {
        const attribute = String(attributeCheck.attribute ?? "");
        const preview = this._checkExecutor.preview(this._eventProbabilitySpec(attributeCheck), {
          attributes: this._runState.attributes,
          modifiers: [],
          person_adjustments: {},
        });
        if (preview.valid) {
          attributeCheck.attribute_value = toInt(preview.attribute_value, 0);
          attributeCheck.chance_percent = preview.chance_percent;
          attributeCheck.kind = String(preview.kind ?? "");
        }
        const attributeReason = this._eventResponseBlockReason(definition, "attribute");
        responses.push({
          response_id: "attribute",
          label: `属性接（${this._attributeDisplayName(attribute)} ${toInt(attributeCheck.difficulty, 0)}）`,
          enabled: attributeReason.length === 0,
          blocked_reason: attributeReason,
        });
      }
      const isCrisis =
        eventId.startsWith("event.sanity_crisis.") ||
        eventId === "event.erosion_crisis.witness";
      if (!isCrisis && !eventData.dark_inserted && this._hasDarkInHand()) {
        responses.push({
          response_id: "dark_override",
          label: "塞入暗牌跳过（暴露 +30）",
          enabled: true,
          blocked_reason: "",
        });
      }
      result.push({
        event_id: eventId,
        display_name: String(definition.display_name ?? ""),
        category: String(definition.category ?? ""),
        display_text: String(definition.display_text ?? ""),
        accept_cost: deepClone(asDict(definition.accept_cost)),
        // 三类应对的效果 id：让界面能写清「结果是什么」（2026-12-11）
        accept_effects: deepClone(definition.accept_effects ?? []),
        decline_effects: deepClone(definition.decline_effects ?? []),
        dark_override_effects: deepClone(definition.dark_override_effects ?? []),
        attribute_check: attributeCheck,
        pending_index: result.length,
        pending_total: pendingTotal,
        responses,
      });
    }
    return result;
  }
}
