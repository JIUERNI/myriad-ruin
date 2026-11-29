// Source: Myriad_Ruin/src/cards/rules/placement/placement_rules.gd

import { CardType } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { deepClone, maxi, toInt } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";
import { HandService } from "../hand_service";

export class PlacementRules {
  static calculateCosts(
    card: CardDefinition,
    targetDefinition: PlacementTargetDefinition,
  ): Record<string, unknown> {
    const isDark = card.type === CardType.DARK;
    const isInsert = targetDefinition.kind === 3; // TargetKind.FACTION_DECK
    let actionCardCost = 0;
    if (!isDark) {
      actionCardCost = maxi(card.actionCardCost, 0);
      if (card.type !== CardType.ACTION) {
        if (PlacementRules.policyBool(targetDefinition.costPolicy, "requires_action_card", false)) {
          actionCardCost += 1;
        }
      }
    }
    let actionSlotCost = 0;
    if (!isDark && PlacementRules.policyBool(targetDefinition.costPolicy, "uses_action_budget", true)) {
      actionSlotCost = maxi(card.actionSlotCost, 0);
    }
    let moneyCost = maxi(card.moneyCost, 0);
    moneyCost += maxi(PlacementRules.policyInt(targetDefinition.costPolicy, "money_cost", 0), 0);
    let extraActionCards = 0;
    if (!isDark) {
      if (card.type === CardType.ACTION) {
        extraActionCards = maxi(actionCardCost - 1, 0);
      } else {
        extraActionCards = actionCardCost;
      }
    }
    const exposureDelta = isInsert ? card.exposureOnInsert : card.exposureOnResolve;
    return {
      action_card_cost: actionCardCost,
      action_slot_cost: actionSlotCost,
      money_cost: moneyCost,
      extra_action_cards: extraActionCards,
      exposure_delta: exposureDelta,
      is_insert: isInsert,
    };
  }

  static targetAcceptsType(
    targetDefinition: PlacementTargetDefinition,
    card: CardDefinition,
  ): boolean {
    if (targetDefinition.acceptsCardTypes.length === 0) return true;
    return targetDefinition.acceptsCardTypes.includes(card.type);
  }

  static targetAcceptsCardId(
    targetDefinition: PlacementTargetDefinition,
    card: CardDefinition,
  ): boolean {
    if (targetDefinition.acceptsCardIds.length === 0) return true;
    return targetDefinition.acceptsCardIds.includes(card.id);
  }

  static targetAcceptsTags(
    targetDefinition: PlacementTargetDefinition,
    card: CardDefinition,
  ): boolean {
    if (targetDefinition.acceptsTags.length === 0) return true;
    for (const tag of card.tags) {
      if (targetDefinition.acceptsTags.includes(tag)) return true;
    }
    return false;
  }

  static cardRequiredTagsSatisfied(
    card: CardDefinition,
    targetDefinition: PlacementTargetDefinition,
  ): boolean {
    for (const requiredTag of card.requiredTags) {
      if (!targetDefinition.acceptsTags.includes(requiredTag)) return false;
    }
    return true;
  }

  static fullTargetCode(targetDefinition: PlacementTargetDefinition): string {
    if (targetDefinition.kind === 0) {
      // TargetKind.SLOT
      return CardErrorCodes.SLOT_OCCUPIED;
    }
    return CardErrorCodes.TARGET_FULL;
  }

  static handTypeFromName(handTypeName: string): number {
    switch (handTypeName) {
      case "action":
        return HandService.HandType.ACTION;
      case "person":
        return HandService.HandType.PERSON;
      case "dark":
        return HandService.HandType.DARK;
      default:
        return -1;
    }
  }

  static countHandTypeForRequirement(
    runState: RunState,
    contentDb: ContentDB,
    handService: HandService | null,
    handType: number,
  ): number {
    if (handType < 0) return 0;
    if (handService !== null) {
      const countResult = handService.enforceHandLimit(handType);
      return toInt(countResult.details.count, 0);
    }
    let count = 0;
    for (const instanceId of runState.hand) {
      const instance = runState.getInstance(instanceId);
      const definition = instance !== null ? contentDb.getCard(instance.definitionId) : null;
      if (definition !== null && definition.type === handType) {
        count += 1;
      }
    }
    return count;
  }

  static countAvailableActionCards(
    runState: RunState,
    contentDb: ContentDB,
    excludedInstanceId: string,
  ): number {
    let count = 0;
    for (const instanceId of runState.hand) {
      if (instanceId === excludedInstanceId) continue;
      const instance = runState.getInstance(instanceId);
      if (instance === null) continue;
      const definition = contentDb.getCard(instance.definitionId);
      if (definition !== null && definition.type === CardType.ACTION) {
        count += 1;
      }
    }
    return count;
  }

  static targetKindNames(kinds: number[]): string[] {
    const result: string[] = [];
    for (const kind of kinds) {
      const text = ContentUtils.targetKindToString(kind);
      if (text.length > 0) result.push(text);
    }
    return result;
  }

  static cardTypeNames(types: number[]): string[] {
    const result: string[] = [];
    for (const cardType of types) {
      const text = ContentUtils.cardTypeToString(cardType);
      if (text.length > 0) result.push(text);
    }
    return result;
  }

  static failure(
    code: string,
    base: Record<string, unknown>,
    extra: Record<string, unknown> = {},
  ): ValidationResult {
    const details = deepClone(base);
    for (const [key, value] of Object.entries(extra)) {
      details[key] = deepClone(value);
    }
    return ValidationResult.failure(code, details);
  }

  static detailInt(details: Record<string, unknown>, key: string): number {
    return toInt(details[key], 0);
  }

  static policyBool(policy: Record<string, unknown>, key: string, defaultValue: boolean): boolean {
    const value = policy[key];
    return typeof value === "boolean" ? value : defaultValue;
  }

  static policyInt(policy: Record<string, unknown>, key: string, defaultValue: number): number {
    return toInt(policy[key], defaultValue);
  }
}
