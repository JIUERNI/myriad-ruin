// Source: Myriad_Ruin/src/cards/rules/placement/placement_committer.gd

import { CardType, TargetKind } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { deepClone, maxi, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import type { ExposureService } from "../exposure_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import type { HandService } from "../hand_service";
import type { PlacementValidator } from "./placement_validator";
import type { ResolutionRunner } from "./resolution_runner";

export class PlacementCommitter {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _exposureService: ExposureService | null;
  private _handService: HandService | null;
  private _factionDeckService: FactionDeckService | null = null;
  private _validator: PlacementValidator;
  private _runner: ResolutionRunner;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    exposureService: ExposureService | null,
    handService: HandService | null,
    validator: PlacementValidator,
    runner: ResolutionRunner,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._exposureService = exposureService;
    this._handService = handService;
    this._validator = validator;
    this._runner = runner;
  }

  setFactionDeckService(factionDeckService: FactionDeckService | null): void {
    this._factionDeckService = factionDeckService;
  }

  commit(
    instanceId: string,
    targetId: string,
    position = 0,
    commandContext: Record<string, unknown> = {},
  ): StateResult {
    const requestedTarget = this._contentDb !== null ? this._contentDb.getTarget(targetId) : null;
    if (
      requestedTarget !== null &&
      this._runner.targetRequiresFaction(requestedTarget) &&
      "faction_id" in commandContext
    ) {
      const requestedFaction = String(commandContext.faction_id ?? "");
      if (
        this._contentDb === null ||
        this._contentDb.getFactionDeckDefinition(requestedFaction) === null
      ) {
        return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
          faction_id: requestedFaction,
          reason: "invalid_resolution_option",
        });
      }
    }

    const validation = this._validator.validate(instanceId, targetId, position, commandContext);
    if (!validation.ok) {
      return StateResult.failure(validation.code, validation.details);
    }

    const instance = this._runState!.getInstance(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_FOUND, validation.details);
    }
    const card = this._contentDb!.getCard(instance.definitionId);
    const targetDefinition = this._contentDb!.getTarget(targetId);
    const targetState = this._runState!.getTargetState(targetId);
    if (card === null || targetDefinition === null || targetState === null) {
      return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, validation.details);
    }

    const details = deepClone(validation.details);
    const isFactionDeck = targetDefinition.kind === TargetKind.FACTION_DECK;
    const actionSlotCost = this._detailInt(details, "action_slot_cost");
    const moneyCost = this._detailInt(details, "money_cost");
    const extraActionCards = this._detailInt(details, "extra_action_cards");
    const eventStart = this._runState!.eventLog.size();
    const privateDarkInsert = isFactionDeck && card.type === CardType.DARK;

    if (isFactionDeck) {
      if (this._factionDeckService === null) {
        return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, validation.details);
      }
      const factionResult = this._factionDeckService.insert(
        this._validator.factionIdForTarget(targetDefinition),
        instanceId,
        position,
      );
      if (!factionResult.ok) {
        return StateResult.failure(factionResult.code, factionResult.details);
      }
      if (privateDarkInsert) {
        this._runState!.removeFromHand(instanceId);
      } else if (this._handService !== null) {
        const handResult = this._handService.removeCard(
          instanceId,
          "placement_faction_deck_insert",
          false,
        );
        if (!handResult.ok) {
          return StateResult.failure(handResult.code, handResult.details);
        }
      } else {
        this._runState!.removeFromHand(instanceId);
      }
      instance.zone = CardInstance.ZONE_FACTION_DECK;
    } else {
      this._runState!.removeFromHand(instanceId);
      instance.zone = CardInstance.ZONE_TARGET;
    }

    instance.state = CardInstance.STATE_PLACED;
    if (!isFactionDeck) {
      instance.placementTargetId = targetId;
      targetState.occupy(instanceId);
    }

    // 人物顶替你干活：不花你的行动牌（2026-11-28）
    if (commandContext.substitute_person !== true) {
      this._runState!.spendActionBudget(actionSlotCost);
    }
    this._runState!.player.forceMoney(maxi(0, this._runState!.money - moneyCost));
    this._consumeExtraActionCards(instanceId, extraActionCards);
    this._runState!.recordCardUse(card.id);
    if (targetId === "target.slot.black_market.trade" && this._runState!.vision) {
      this._runState!.vision.recordTrade("black_market");
    }
    if (card.type === CardType.DARK) {
      this._runState!.markDarkInserted(this._factionIdForTarget(targetId, targetDefinition));
    }
    if (!isFactionDeck) {
      this._runState!.advanceRevision();
    }

    const committedEvent: Record<string, unknown> = {
      target_id: targetId,
      target_kind: ContentUtils.targetKindToString(targetDefinition.kind),
      action_card_cost: this._detailInt(details, "action_card_cost"),
      action_slot_cost: actionSlotCost,
      revision: this._runState!.revision,
    };
    if (!privateDarkInsert) {
      committedEvent.instance_id = instanceId;
      committedEvent.definition_id = card.id;
    }
    this._runState!.recordEvent("placement_committed", committedEvent);

    let immediateExposure = 0;
    if (!(card.type === CardType.DARK && Boolean(commandContext.defer_dark_insert_exposure ?? false))) {
      immediateExposure = this._applyImmediateExposure(card, targetDefinition);
    }
    const resolution = this._runner.resolve(instance, card, targetDefinition, commandContext);
    this._runner.recordRequirementFlags(targetDefinition);

    const events = this._runState!.eventLog.getEventsFrom(eventStart).map((ev) => ({
      kind: String(ev.kind ?? ""),
      payload: ev,
    }));
    const result = StateResult.success({}, events);
    result.details = details;
    if (privateDarkInsert) {
      delete result.details.instance_id;
    }
    result.details.exposure_applied = immediateExposure;
    result.resolution = resolution;
    if (Object.keys(resolution).length > 0) {
      result.details.resolution = deepClone(resolution);
    }
    return result;
  }

  returnToHand(instanceId: string): StateResult {
    const validation = this._validator.validateReturnToHand(instanceId);
    if (!validation.ok) {
      return StateResult.failure(validation.code, validation.details);
    }
    if (this._handService !== null) {
      const handValidation = this._handService.canAdd(instanceId, "placement_return");
      if (!handValidation.ok) {
        return StateResult.failure(handValidation.code, handValidation.details);
      }
    }
    const instance = this._runState!.getInstance(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_FOUND, validation.details);
    }
    const eventStart = this._runState!.eventLog.size();
    const previousTargetId = instance.placementTargetId;
    if (previousTargetId.length > 0) {
      const targetState = this._runState!.getTargetState(previousTargetId);
      if (targetState !== null) targetState.release(instanceId);
    } else {
      for (const targetState of this._runState!.getTargetStates()) {
        if (targetState.isOccupiedBy(instanceId)) targetState.release(instanceId);
      }
    }
    this._runState!.removeFromDrawPile(instanceId);
    this._runState!.removeFromDiscardPile(instanceId);
    instance.state = CardInstance.STATE_IDLE;
    instance.placementTargetId = "";
    if (this._handService !== null) {
      const handResult = this._handService.addCard(instanceId, "placement_return");
      if (!handResult.ok) return handResult;
    } else {
      instance.zone = CardInstance.ZONE_HAND;
      this._runState!.addToHand(instanceId);
      this._runState!.advanceRevision();
    }
    this._runState!.recordEvent("card_returned_to_hand", {
      instance_id: instanceId,
      previous_target_id: previousTargetId,
      revision: this._runState!.revision,
    });
    const events = this._runState!.eventLog.getEventsFrom(eventStart).map((ev) => ({
      kind: String(ev.kind ?? ""),
      payload: ev,
    }));
    const result = StateResult.success({}, events);
    result.details = deepClone(validation.details);
    result.details.previous_target_id = previousTargetId;
    result.details.action_card_cost = 0;
    result.details.action_slot_cost = 0;
    result.details.money_cost = 0;
    return result;
  }

  relocate(instanceId: string, targetId: string): StateResult {
    const validation = this._validator.validateRelocation(instanceId, targetId);
    if (!validation.ok) {
      return StateResult.failure(validation.code, validation.details);
    }
    const instance = this._runState!.getInstance(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_FOUND, validation.details);
    }
    const fromTargetId = String(validation.details.from_target_id ?? "");
    const sourceState = this._runState!.getTargetState(fromTargetId);
    const targetState = this._runState!.getTargetState(targetId);
    if (sourceState === null || targetState === null) {
      return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, validation.details);
    }
    const eventStart = this._runState!.eventLog.size();
    if (!sourceState.release(instanceId)) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_PLACED, validation.details);
    }
    targetState.occupy(instanceId);
    instance.placementTargetId = targetId;
    instance.zone = CardInstance.ZONE_TARGET;
    instance.state = CardInstance.STATE_PLACED;
    this._runState!.advanceRevision();
    this._runState!.recordEvent("card_relocated", {
      instance_id: instanceId,
      definition_id: instance.definitionId,
      from_target_id: fromTargetId,
      to_target_id: targetId,
      revision: this._runState!.revision,
    });
    const events = this._runState!.eventLog.getEventsFrom(eventStart).map((ev) => ({
      kind: String(ev.kind ?? ""),
      payload: ev,
    }));
    const result = StateResult.success({}, events);
    result.details = deepClone(validation.details);
    return result;
  }

  private _consumeExtraActionCards(placedInstanceId: string, count: number): void {
    if (count <= 0) return;
    let consumed = 0;
    for (const instanceId of [...this._runState!.hand]) {
      if (consumed >= count) break;
      if (instanceId === placedInstanceId) continue;
      const instance = this._runState!.getInstance(instanceId);
      if (instance === null) continue;
      const definition = this._contentDb!.getCard(instance.definitionId);
      if (definition === null || definition.type !== CardType.ACTION) continue;
      this._runState!.removeFromHand(instanceId);
      instance.zone = CardInstance.ZONE_ACTION_DISCARD;
      instance.state = CardInstance.STATE_RESOLVED;
      instance.placementTargetId = "";
      this._runState!.addToDiscard(instanceId);
      this._runState!.recordEvent("action_card_consumed", {
        instance_id: instanceId,
        reason: "placement_cost",
        source_instance_id: placedInstanceId,
      });
      consumed += 1;
    }
  }

  private _factionIdForTarget(
    targetId: string,
    definition: PlacementTargetDefinition | null,
  ): string {
    if (targetId.startsWith("target.faction_deck.")) {
      return targetId.slice("target.faction_deck.".length);
    }
    if (definition !== null && definition.ownerId.startsWith("faction.")) {
      return definition.ownerId.slice("faction.".length);
    }
    return "";
  }

  private _applyImmediateExposure(
    card: CardDefinition,
    targetDefinition: PlacementTargetDefinition,
  ): number {
    if (targetDefinition.kind !== TargetKind.FACTION_DECK) return 0;
    let exposureAmount = card.exposureOnInsert;
    if (card.type === CardType.DARK) {
      exposureAmount =
        this._runState!.ruleConfig !== null
          ? this._runState!.ruleConfig.darkInsertExposureFixed
          : 0;
    }
    if (exposureAmount === 0 || this._exposureService === null) return 0;
    const view = this._exposureService.apply(
      exposureAmount,
      "card",
      card.id,
      "insert",
      card.type === CardType.DARK ? "dark" : "action",
    );
    this._runState!.recordEvent("exposure_applied", {
      amount: exposureAmount,
      total: view.total,
      month_delta: view.monthDelta,
      source_id: card.id,
      timing: "insert",
    });
    return exposureAmount;
  }

  private _detailInt(details: Record<string, unknown>, key: string): number {
    return toInt(details[key], 0);
  }
}
