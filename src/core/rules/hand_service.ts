// Source: Myriad_Ruin/src/cards/rules/hand_service.gd

import { CardType } from "../content/card_context_enum";
import type { CardDefinition } from "../content/card_definition";
import type { ContentDB } from "../content/content_db";
import { clampi } from "../gdcompat";
import { CardInstance } from "../state/card_instance";
import type { RunState } from "../state/run_state";
import { StateResult } from "../state/state_result";
import { ValidationResult } from "../state/validation_result";
import { CardErrorCodes } from "./error_codes";

export class HandService {
  static readonly SortMode = {
    MANUAL: 0,
    TYPE_THEN_COST: 1,
    COST: 2,
    NAME: 3,
  } as const;

  static readonly HandType = {
    ACTION: 0,
    PERSON: 1,
    DARK: 2,
    ITEM: 6,
  } as const;

  private _runState: RunState | null;
  private _contentDb: ContentDB | null;

  constructor(runState: RunState | null, contentDb: ContentDB | null = null) {
    this._runState = runState;
    this._contentDb = contentDb;
  }

  getHandInstanceIds(): string[] {
    if (this._runState === null) return [];
    return [...this._runState.hand];
  }

  getHandCount(): number {
    return this._runState !== null ? this._runState.hand.length : 0;
  }

  isInHand(instanceId: string): boolean {
    return this._runState !== null && this._runState.isInHand(instanceId);
  }

  getHandLimit(handType: number): number {
    if (this._runState === null || this._runState.ruleConfig === null) return 0;
    switch (handType) {
      case HandService.HandType.ACTION:
        return this._runState.ruleConfig.actionCardHandLimit;
      case HandService.HandType.PERSON: {
        const personLimit = this._runState.ruleConfig.personCardHandLimit;
        return (
          personLimit + (this._runState.ranks !== null ? this._runState.ranks.extraPersonHandLimit() : 0)
        );
      }
      case HandService.HandType.DARK:
        return this._runState.ruleConfig.darkCardHandLimit;
      case HandService.HandType.ITEM:
        return this._runState.ruleConfig.itemCardHandLimit;
      default:
        return 0;
    }
  }

  enforceHandLimit(handType: number): ValidationResult {
    const limit = this.getHandLimit(handType);
    const count = this._countHandType(handType);
    if (limit <= 0 || count < limit) {
      return ValidationResult.success({ hand_type: handType, count, limit });
    }
    return ValidationResult.failure(CardErrorCodes.HAND_LIMIT_REACHED, {
      hand_type: handType,
      count,
      limit,
    });
  }

  hasReachedLimit(handType: number): boolean {
    return !this.enforceHandLimit(handType).ok;
  }

  canAdd(instanceId: string, reason: string): ValidationResult {
    const details: Record<string, unknown> = { instance_id: instanceId, reason };
    if (this._runState === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED, details);
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_FOUND, details);
    }
    if (instance.state === CardInstance.STATE_DESTROYED || instance.state === "destroyed") {
      return ValidationResult.failure(CardErrorCodes.CARD_DESTROYED, details);
    }
    if (this._runState.isInHand(instanceId)) {
      return ValidationResult.failure(CardErrorCodes.CARD_ALREADY_IN_HAND, details);
    }
    const definition = this._getDefinition(instance);
    if (this._contentDb !== null && definition === null) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_FOUND, {
        instance_id: instanceId,
        definition_id: instance.definitionId,
        reason,
      });
    }
    if (
      definition !== null &&
      (definition.type === CardType.ACTION ||
        definition.type === CardType.PERSON ||
        definition.type === CardType.DARK ||
        definition.type === CardType.ITEM)
    ) {
      const limitResult = this.enforceHandLimit(definition.type);
      if (!limitResult.ok) {
        limitResult.details.instance_id = instanceId;
        limitResult.details.reason = reason;
        return limitResult;
      }
    }
    return ValidationResult.success(details);
  }

  canRemove(instanceId: string): ValidationResult {
    if (!this.isInHand(instanceId)) {
      return ValidationResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        instance_id: instanceId,
      });
    }
    return ValidationResult.success({ instance_id: instanceId });
  }

  addCard(instanceId: string, reason: string): StateResult {
    const eventStart = this._eventStart();
    const validation = this.canAdd(instanceId, reason);
    if (!validation.ok) {
      if (this._runState !== null) {
        this._runState.recordEvent("hand_card_rejected", {
          instance_id: instanceId,
          reason,
          code: validation.code,
        });
      }
      const failure = StateResult.failure(validation.code, validation.details);
      failure.events = this._eventsFrom(eventStart);
      return failure;
    }
    const instance = this._runState!.getInstance(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_FOUND, { instance_id: instanceId });
    }
    this._runState!.addToHand(instanceId);
    instance.zone = CardInstance.ZONE_HAND;
    this._runState!.advanceRevision();
    this._runState!.recordEvent("hand_card_added", { instance_id: instanceId, reason });
    return StateResult.success({}, this._eventsFrom(eventStart));
  }

  removeCard(instanceId: string, reason: string, advanceRevision = true): StateResult {
    const eventStart = this._eventStart();
    const validation = this.canRemove(instanceId);
    if (!validation.ok) {
      return this._failureFromValidation(validation, eventStart);
    }
    this._runState!.removeFromHand(instanceId);
    if (advanceRevision) {
      this._runState!.advanceRevision();
    }
    this._runState!.recordEvent("hand_card_removed", { instance_id: instanceId, reason });
    return StateResult.success({}, this._eventsFrom(eventStart));
  }

  moveToDiscard(instanceId: string, reason: string): StateResult {
    const eventStart = this._eventStart();
    const validation = this.canRemove(instanceId);
    if (!validation.ok) {
      return this._failureFromValidation(validation, eventStart);
    }
    const instance = this._runState!.getInstance(instanceId);
    const definition = this._getDefinition(instance);
    if (definition === null || definition.type !== CardType.ACTION) {
      return this._failure(CardErrorCodes.HAND_DISCARD_UNSUPPORTED, {
        instance_id: instanceId,
        reason,
      });
    }
    this._runState!.removeFromHand(instanceId);
    if (!this._runState!.actionDiscardPile.includes(instanceId)) {
      this._runState!.actionDiscardPile.push(instanceId);
    }
    if (instance !== null) {
      instance.zone = CardInstance.ZONE_ACTION_DISCARD;
    }
    this._runState!.advanceRevision();
    this._runState!.recordEvent("hand_card_discarded", { instance_id: instanceId, reason });
    return StateResult.success({}, this._eventsFrom(eventStart));
  }

  sortHand(mode: number): StateResult {
    const eventStart = this._eventStart();
    if (this._runState === null) {
      return this._failure(CardErrorCodes.RUN_NOT_STARTED, {});
    }
    if (mode !== HandService.SortMode.MANUAL) {
      for (let index = 1; index < this._runState.hand.length; index++) {
        const instanceId = this._runState.hand[index]!;
        let insertIndex = index;
        while (
          insertIndex > 0 &&
          this._comesBefore(instanceId, this._runState.hand[insertIndex - 1]!, mode)
        ) {
          this._runState.hand[insertIndex] = this._runState.hand[insertIndex - 1]!;
          insertIndex -= 1;
        }
        this._runState.hand[insertIndex] = instanceId;
      }
    }
    this._runState.advanceRevision();
    this._runState.recordEvent("hand_sorted", { mode });
    return StateResult.success({}, this._eventsFrom(eventStart));
  }

  moveCardInHand(instanceId: string, toIndex: number): StateResult {
    const eventStart = this._eventStart();
    const validation = this.canRemove(instanceId);
    if (!validation.ok) {
      return this._failureFromValidation(validation, eventStart);
    }
    const sourceIndex = this._runState!.hand.indexOf(instanceId);
    const targetIndex = clampi(toIndex, 0, this._runState!.hand.length - 1);
    this._runState!.hand.splice(sourceIndex, 1);
    this._runState!.hand.splice(targetIndex, 0, instanceId);
    this._runState!.advanceRevision();
    this._runState!.recordEvent("hand_card_moved", {
      instance_id: instanceId,
      from_index: sourceIndex,
      to_index: targetIndex,
    });
    return StateResult.success({}, this._eventsFrom(eventStart));
  }

  private _countHandType(handType: number): number {
    if (this._runState === null) return 0;
    let count = 0;
    for (const instanceId of this._runState.hand) {
      const instance = this._runState.getInstance(instanceId);
      const definition = this._getDefinition(instance);
      if (definition !== null && definition.type === handType) {
        count += 1;
      }
    }
    return count;
  }

  private _getDefinition(instance: CardInstance | null): CardDefinition | null {
    if (instance === null || this._contentDb === null) return null;
    return this._contentDb.getCard(instance.definitionId);
  }

  private _comesBefore(leftId: string, rightId: string, mode: number): boolean {
    const leftInstance = this._runState!.getInstance(leftId);
    const rightInstance = this._runState!.getInstance(rightId);
    const leftDefinition = this._getDefinition(leftInstance);
    const rightDefinition = this._getDefinition(rightInstance);
    switch (mode) {
      case HandService.SortMode.TYPE_THEN_COST: {
        const leftType = leftDefinition !== null ? leftDefinition.type : 2147483647;
        const rightType = rightDefinition !== null ? rightDefinition.type : 2147483647;
        if (leftType !== rightType) return leftType < rightType;
        const leftCost = leftDefinition !== null ? leftDefinition.actionCardCost : 0;
        const rightCost = rightDefinition !== null ? rightDefinition.actionCardCost : 0;
        if (leftCost !== rightCost) return leftCost < rightCost;
        break;
      }
      case HandService.SortMode.COST: {
        const leftCost = leftDefinition !== null ? leftDefinition.actionCardCost : 0;
        const rightCost = rightDefinition !== null ? rightDefinition.actionCardCost : 0;
        if (leftCost !== rightCost) return leftCost < rightCost;
        break;
      }
      case HandService.SortMode.NAME: {
        const leftName = this._displayName(leftDefinition, leftInstance);
        const rightName = this._displayName(rightDefinition, rightInstance);
        if (leftName !== rightName) return leftName < rightName;
        break;
      }
    }
    return leftId < rightId;
  }

  private _displayName(
    definition: CardDefinition | null,
    instance: CardInstance | null,
  ): string {
    if (definition === null) {
      return instance !== null ? instance.definitionId : "";
    }
    if ("display_name" in definition.metadata) {
      return String(definition.metadata.display_name);
    }
    return definition.titleKey.length > 0 ? definition.titleKey : definition.id;
  }

  private _eventStart(): number {
    return this._runState !== null && this._runState.eventLog ? this._runState.eventLog.size() : 0;
  }

  private _eventsFrom(startIndex: number): { kind: string; payload: Record<string, unknown> }[] {
    if (this._runState === null || !this._runState.eventLog) return [];
    return this._runState.eventLog.getEventsFrom(startIndex).map((ev) => ({
      kind: String(ev.kind ?? ""),
      payload: ev,
    }));
  }

  private _failureFromValidation(
    validation: ValidationResult,
    eventStart: number,
  ): StateResult {
    const result = this._failure(validation.code, validation.details);
    result.events = this._eventsFrom(eventStart);
    return result;
  }

  private _failure(code: string, details: Record<string, unknown>): StateResult {
    return StateResult.failure(code, details);
  }
}
