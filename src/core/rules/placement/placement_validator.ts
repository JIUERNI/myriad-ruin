// Source: Myriad_Ruin/src/cards/rules/placement/placement_validator.gd

import { CardType, TargetKind } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";
import type { FactionDeckService } from "../faction/faction_deck_service";
import { FactionIntelService } from "../faction/faction_intel_service";
import type { HandService } from "../hand_service";
import { VisibilityRules } from "../visibility/visibility_rules";
import { PlacementRules } from "./placement_rules";

export class PlacementValidator {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _handService: HandService | null;
  private _factionDeckService: FactionDeckService | null = null;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    handService: HandService | null = null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._handService = handService;
  }

  setFactionDeckService(factionDeckService: FactionDeckService | null): void {
    this._factionDeckService = factionDeckService;
  }

  validate(
    instanceId: string,
    targetId: string,
    position = 0,
    context: Record<string, unknown> = {},
  ): ValidationResult {
    const base: Record<string, unknown> = { instance_id: instanceId, target_id: targetId };
    if (this._contentDb === null) {
      return PlacementRules.failure(CardErrorCodes.CONTENT_NOT_LOADED, base);
    }
    if (this._runState === null) {
      return PlacementRules.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    if (this._runState.phase !== RunState.PHASE_PLACEMENT) {
      return PlacementRules.failure(CardErrorCodes.WRONG_PHASE, base, {
        phase: this._runState.phase,
      });
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    // 顶替的人从人事区出场，不在手牌（2026-11-29）
    if (context.substitute_person !== true && (!this._runState.isInHand(instanceId) || instance.zone !== CardInstance.ZONE_HAND)) {
      return PlacementRules.failure(CardErrorCodes.NOT_IN_HAND, base);
    }
    const card = this._contentDb.getCard(instance.definitionId);
    if (card === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base, {
        definition_id: instance.definitionId,
      });
    }
    const targetDefinition = this._contentDb.getTarget(targetId);
    if (targetDefinition === null) {
      return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    const targetState = this._runState.getTargetState(targetId);
    if (targetState === null) {
      return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    if (!targetDefinition.visible) {
      return PlacementRules.failure(CardErrorCodes.TARGET_HIDDEN, base);
    }
    if (targetState.locked) {
      return PlacementRules.failure(CardErrorCodes.TARGET_LOCKED, base, {
        lock_reason: targetState.lockReason,
      });
    }
    if (targetDefinition.ownerId.startsWith("node.")) {
      const locationId = targetDefinition.ownerId.slice("node.".length);
      if (this._runState.flow.isLocationClosed(locationId, this._runState.month)) {
        return PlacementRules.failure(CardErrorCodes.LOCATION_CLOSED, base, {
          location_id: locationId,
        });
      }
    }

    const isFactionDeck = targetDefinition.kind === TargetKind.FACTION_DECK;
    // 人物顶替：绕过「这张卡能放哪些目标」的限制（人替你去干，卡只是媒介）
    const substitutePersonEarly = context.substitute_person === true;
    const actionInsert = isFactionDeck && card.type === CardType.ACTION;
    const intelAction =
      targetDefinition.kind === TargetKind.FACTION_INTEL && card.type === CardType.ACTION;
    if (
      card.allowedTargetKinds.length > 0 &&
      !card.allowedTargetKinds.includes(targetDefinition.kind) &&
      !actionInsert &&
      !intelAction &&
      !substitutePersonEarly
    ) {
      return PlacementRules.failure(CardErrorCodes.INVALID_TARGET_KIND, base, {
        target_kind: ContentUtils.targetKindToString(targetDefinition.kind),
        allowed_target_kinds: PlacementRules.targetKindNames(card.allowedTargetKinds),
      });
    }
    if (card.allowedTargetRefs.length > 0 && !card.allowedTargetRefs.includes(targetId)) {
      return PlacementRules.failure(CardErrorCodes.INVALID_TARGET_REF, base, {
        allowed_target_refs: [...card.allowedTargetRefs],
      });
    }
    // 人物顶替（2026-11-28）：人物卡可以替你去干那个槽，不受槽位收牌类型限制
    const substitutePerson = context.substitute_person === true;
    if (!isFactionDeck && !substitutePerson && !PlacementRules.targetAcceptsType(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "card_type",
        target_accepts_types: PlacementRules.cardTypeNames(targetDefinition.acceptsCardTypes),
      });
    }
    if (!PlacementRules.targetAcceptsCardId(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, { reason: "card_id" });
    }
    if (!substitutePerson && !PlacementRules.targetAcceptsTags(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "tags",
        target_accepts_tags: [...targetDefinition.acceptsTags],
      });
    }
    if (!PlacementRules.cardRequiredTagsSatisfied(card, targetDefinition)) {
      return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
        reason: "required_tags",
        required_tags: [...card.requiredTags],
      });
    }
    const requirementCheck = this._validateRequirements(targetDefinition, base, context);
    if (!requirementCheck.ok) {
      return requirementCheck;
    }

    if (targetDefinition.kind === TargetKind.FACTION_INTEL) {
      const intelFactionId = this.factionIdForTarget(targetDefinition);
      if (!VisibilityRules.isFactionPublicState(this._runState, intelFactionId)) {
        return PlacementRules.failure(CardErrorCodes.TARGET_HIDDEN, base, {
          faction_id: intelFactionId,
        });
      }
      const intelVerdict = new FactionIntelService(this._runState, this._contentDb).canGather(
        intelFactionId,
      );
      if (!intelVerdict.ok) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, intelVerdict);
      }
    }

    if (targetDefinition.kind === TargetKind.FACTION_PERSONNEL) {
      const personnelFactionId = this.factionIdForTarget(targetDefinition);
      if (!VisibilityRules.isFactionPublicState(this._runState, personnelFactionId)) {
        return PlacementRules.failure(CardErrorCodes.TARGET_HIDDEN, base, {
          faction_id: personnelFactionId,
        });
      }
      if (card.type !== CardType.PERSON && card.type !== CardType.CONTACT) {
        return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
          reason: "personnel_requires_person_card",
        });
      }
      if (!this._runState.persons || this._runState.persons.assignedTo(personnelFactionId).length >= 1) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
          reason: "faction_personnel_full",
          faction_id: personnelFactionId,
        });
      }
    }

    if (isFactionDeck) {
      if (this._factionDeckService === null) {
        return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base, {
          reason: "faction_deck_service_unavailable",
        });
      }
      const insertCheck = this._factionDeckService.validateInsert(
        this.factionIdForTarget(targetDefinition),
        instanceId,
        position,
      );
      if (!insertCheck.ok) {
        for (const [k, v] of Object.entries(base)) {
          insertCheck.details[k] = deepClone(v);
        }
        return insertCheck;
      }
      base.faction_id = this.factionIdForTarget(targetDefinition);
      base.position = position;
      base.pending_dark_count = this._factionDeckService.getPendingDarkCount(
        this.factionIdForTarget(targetDefinition),
      );
    }

    if (card.type === CardType.DARK) {
      const darkCheck = this._validateDarkInsertion(targetDefinition);
      if (!darkCheck.ok) {
        for (const [k, v] of Object.entries(base)) {
          darkCheck.details[k] = deepClone(v);
        }
        return darkCheck;
      }
    }

    const extraSlotCount = this._runState.ranks !== null ? this._runState.ranks.extraSlotCount() : 0;
    if (
      !isFactionDeck &&
      targetDefinition.capacity > 0 &&
      targetState.occupiedCount() >= targetDefinition.capacity + extraSlotCount
    ) {
      return PlacementRules.failure(PlacementRules.fullTargetCode(targetDefinition), base, {
        capacity: targetDefinition.capacity,
        occupied: targetState.occupiedCount(),
      });
    }
    if (targetState.reservedBy.length > 0 && targetState.reservedBy !== instanceId) {
      return PlacementRules.failure(PlacementRules.fullTargetCode(targetDefinition), base, {
        reserved_by: targetState.reservedBy,
      });
    }
    const limit = card.perMonthLimit;
    const usedThisMonth = toInt(this._runState.cardUseCountsThisMonth[card.id], 0);
    if (limit > 0 && usedThisMonth >= limit) {
      return PlacementRules.failure(CardErrorCodes.CARD_USE_LIMIT_REACHED, base, {
        limit,
        used: usedThisMonth,
      });
    }

    const costs = PlacementRules.calculateCosts(card, targetDefinition);
    const details = deepClone(base);
    for (const [key, val] of Object.entries(costs)) {
      details[key] = deepClone(val);
    }
    if (toInt(costs.action_slot_cost, 0) > this._runState.actionBudget) {
      return PlacementRules.failure(CardErrorCodes.ACTION_BUDGET_EXHAUSTED, details, {
        required: toInt(costs.action_slot_cost, 0),
        available: this._runState.actionBudget,
      });
    }
    if (toInt(costs.money_cost, 0) > this._runState.money) {
      return PlacementRules.failure(CardErrorCodes.NOT_ENOUGH_MONEY, details, {
        required: toInt(costs.money_cost, 0),
        available: this._runState.money,
      });
    }
    const availableActionCards = this._countAvailableActionCards(instanceId);
    if (toInt(costs.extra_action_cards, 0) > availableActionCards) {
      return PlacementRules.failure(CardErrorCodes.NOT_ENOUGH_ACTION_CARDS, details, {
        required: toInt(costs.extra_action_cards, 0),
        available: availableActionCards,
      });
    }
    return ValidationResult.success(details);
  }

  validateReturnToHand(instanceId: string): ValidationResult {
    const base: Record<string, unknown> = { instance_id: instanceId };
    if (this._contentDb === null) {
      return PlacementRules.failure(CardErrorCodes.CONTENT_NOT_LOADED, base);
    }
    if (this._runState === null) {
      return PlacementRules.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    if (instance.zone === CardInstance.ZONE_HAND || this._runState.isInHand(instanceId)) {
      return PlacementRules.failure(CardErrorCodes.CARD_ALREADY_IN_HAND, base);
    }
    return ValidationResult.success(base);
  }

  validateRelocation(instanceId: string, targetId: string): ValidationResult {
    const base: Record<string, unknown> = { instance_id: instanceId, target_id: targetId };
    if (this._contentDb === null) {
      return PlacementRules.failure(CardErrorCodes.CONTENT_NOT_LOADED, base);
    }
    if (this._runState === null) {
      return PlacementRules.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    if (instance.zone !== CardInstance.ZONE_TARGET || instance.state !== CardInstance.STATE_PLACED) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_PLACED, base);
    }
    const sourceTargetId = instance.placementTargetId;
    if (sourceTargetId.length === 0) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_PLACED, base);
    }
    if (sourceTargetId === targetId) {
      return PlacementRules.failure(CardErrorCodes.SAME_TARGET, base, {
        from_target_id: sourceTargetId,
      });
    }
    const card = this._contentDb.getCard(instance.definitionId);
    if (card === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base, {
        definition_id: instance.definitionId,
      });
    }
    if (card.type === CardType.DARK) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "dark_card_relocation",
      });
    }
    const sourceDefinition = this._contentDb.getTarget(sourceTargetId);
    const sourceState = this._runState.getTargetState(sourceTargetId);
    if (sourceDefinition === null || sourceState === null) {
      return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base, {
        source_target_id: sourceTargetId,
      });
    }
    if (sourceDefinition.kind !== TargetKind.DECK) {
      return PlacementRules.failure(CardErrorCodes.INVALID_TARGET_KIND, base, {
        reason: "source_not_deck",
        source_kind: ContentUtils.targetKindToString(sourceDefinition.kind),
      });
    }
    if (!sourceState.isOccupiedBy(instanceId)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_PLACED, base, {
        reason: "source_not_occupied",
      });
    }
    const targetDefinition = this._contentDb.getTarget(targetId);
    const targetState = this._runState.getTargetState(targetId);
    if (targetDefinition === null || targetState === null) {
      return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    if (targetDefinition.kind !== TargetKind.DECK) {
      return PlacementRules.failure(CardErrorCodes.INVALID_TARGET_KIND, base, {
        reason: "target_not_deck",
        target_kind: ContentUtils.targetKindToString(targetDefinition.kind),
      });
    }
    if (!targetDefinition.visible) {
      return PlacementRules.failure(CardErrorCodes.TARGET_HIDDEN, base);
    }
    if (targetState.locked) {
      return PlacementRules.failure(CardErrorCodes.TARGET_LOCKED, base, {
        lock_reason: targetState.lockReason,
      });
    }
    if (!PlacementRules.targetAcceptsType(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "card_type",
        target_accepts_types: PlacementRules.cardTypeNames(targetDefinition.acceptsCardTypes),
      });
    }
    if (!PlacementRules.targetAcceptsCardId(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, { reason: "card_id" });
    }
    if (!PlacementRules.targetAcceptsTags(targetDefinition, card)) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "tags",
        target_accepts_tags: [...targetDefinition.acceptsTags],
      });
    }
    const extraSlotCount = this._runState.ranks !== null ? this._runState.ranks.extraSlotCount() : 0;
    if (
      targetDefinition.capacity > 0 &&
      targetState.occupiedCount() >= targetDefinition.capacity + extraSlotCount
    ) {
      return PlacementRules.failure(PlacementRules.fullTargetCode(targetDefinition), base, {
        capacity: targetDefinition.capacity,
        occupied: targetState.occupiedCount(),
      });
    }
    if (targetState.reservedBy.length > 0 && targetState.reservedBy !== instanceId) {
      return PlacementRules.failure(PlacementRules.fullTargetCode(targetDefinition), base, {
        reserved_by: targetState.reservedBy,
      });
    }
    const details = deepClone(base);
    details.from_target_id = sourceTargetId;
    details.action_card_cost = 0;
    details.action_slot_cost = 0;
    details.money_cost = 0;
    return ValidationResult.success(details);
  }

  factionIdForTarget(targetDefinition: PlacementTargetDefinition): string {
    if (targetDefinition.id.startsWith("target.faction_deck.")) {
      return targetDefinition.id.slice("target.faction_deck.".length);
    }
    if (targetDefinition.ownerId.startsWith("faction.")) {
      return targetDefinition.ownerId.slice("faction.".length);
    }
    return "";
  }

  private _validateDarkInsertion(targetDefinition: PlacementTargetDefinition): ValidationResult {
    if (targetDefinition.kind !== TargetKind.FACTION_DECK) {
      return ValidationResult.failure(CardErrorCodes.INVALID_TARGET_KIND, {
        reason: "dark_requires_faction_deck",
        target_kind: ContentUtils.targetKindToString(targetDefinition.kind),
      });
    }
    const minMonth =
      this._runState!.ruleConfig !== null
        ? this._runState!.ruleConfig.darkCardMinMonth
        : RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH;
    if (this._runState!.month < minMonth) {
      return ValidationResult.failure(CardErrorCodes.DARK_INSERT_TOO_EARLY, {
        required_month: minMonth,
        month: this._runState!.month,
      });
    }
    const insertLimit =
      this._runState!.ruleConfig !== null
        ? this._runState!.ruleConfig.darkCardInsertsPerMonth
        : RuleConfig.DEFAULT_DARK_CARD_INSERTS_PER_MONTH;
    if (this._runState!.darkInsertsThisMonth >= insertLimit) {
      return ValidationResult.failure(CardErrorCodes.DARK_LIMIT_REACHED, {
        limit: insertLimit,
        used: this._runState!.darkInsertsThisMonth,
      });
    }
    return ValidationResult.success();
  }

  private _validateRequirements(
    target: PlacementTargetDefinition,
    base: Record<string, unknown>,
    context: Record<string, unknown> = {},
  ): ValidationResult {
    const requirements = target.requirements;
    if (Object.keys(requirements).length === 0) {
      return ValidationResult.success(base);
    }
    const timing = String(requirements.timing ?? "commit");
    if (timing !== "resolution" && "attribute" in requirements) {
      const attribute = String(requirements.attribute ?? "");
      if (this._attributeValue(attribute, context) < toInt(requirements.min, 0)) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
          reason: "attribute",
          attribute,
          required: toInt(requirements.min, 0),
        });
      }
    }
    if (timing !== "resolution" && "resource" in requirements) {
      const resource = String(requirements.resource ?? "");
      if (resource === "money" && this._runState!.money < toInt(requirements.min, 0)) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
          reason: "resource",
          resource,
          required: toInt(requirements.min, 0),
        });
      }
    }
    // 月份门：某些活要等月份到了才开（2026-11-28）
    if ("min_month" in requirements) {
      const requiredMonth = toInt(requirements.min_month, 0);
      if (requiredMonth > 0 && this._runState!.month < requiredMonth) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
          reason: "min_month",
          required_month: requiredMonth,
          current_month: this._runState!.month,
        });
      }
    }
    const monthInterval = asDict(requirements.month_interval);
    if (Object.keys(monthInterval).length > 0) {
      const flagKey = String(monthInterval.flag_key ?? "");
      const interval = toInt(monthInterval.interval, 0);
      const lastMonth = this._runState!.flow.lastMonth(flagKey);
      if (lastMonth >= 0 && this._runState!.month - lastMonth < interval) {
        return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
          reason: "month_interval_cooldown",
          flag_key: flagKey,
          last_month: lastMonth,
          current_month: this._runState!.month,
          interval,
          message: `冷却中：此行动每 ${interval} 个月才能执行一次。`,
        });
      }
    }
    const handLimit = asDict(requirements.hand_type_limit);
    if (Object.keys(handLimit).length > 0) {
      const handTypeName = String(handLimit.hand_type ?? "");
      const handType = PlacementRules.handTypeFromName(handTypeName);
      const limit = toInt(handLimit.limit, 0);
      const count = this._countHandTypeForRequirement(handType);
      if (handType < 0 || (limit > 0 && count >= limit)) {
        return PlacementRules.failure(CardErrorCodes.HAND_LIMIT_REACHED, base, {
          reason: "hand_type_limit",
          hand_type: handTypeName,
          count,
          limit,
        });
      }
    }
    return ValidationResult.success(base);
  }

  private _attributeValue(attribute: string, context: Record<string, unknown> = {}): number {
    const actorPersonId = String(context.actor_person_id ?? "");
    if (
      actorPersonId.length > 0 &&
      this._runState!.persons &&
      this._runState!.persons.isAlive(actorPersonId)
    ) {
      const personAttributes = this._runState!.persons.personAttributes(actorPersonId);
      if (attribute in personAttributes) {
        return toInt(personAttributes[attribute], 0);
      }
    }
    return toInt(this._runState!.attributes[attribute], -2147483648);
  }

  private _countAvailableActionCards(excludedInstanceId: string): number {
    return PlacementRules.countAvailableActionCards(
      this._runState!,
      this._contentDb!,
      excludedInstanceId,
    );
  }

  private _countHandTypeForRequirement(handType: number): number {
    return PlacementRules.countHandTypeForRequirement(
      this._runState!,
      this._contentDb!,
      this._handService,
      handType,
    );
  }
}
