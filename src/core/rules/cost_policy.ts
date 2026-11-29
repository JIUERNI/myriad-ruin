// Source: Myriad_Ruin/src/cards/rules/cost_policy.gd

import { CardType } from "../content/card_context_enum";
import type { ContentDB } from "../content/content_db";
import { CardInstance } from "../state/card_instance";
import type { RunState } from "../state/run_state";
import { StateResult } from "../state/state_result";
import { ValidationResult } from "../state/validation_result";
import { CardErrorCodes } from "./error_codes";

export class CostPolicy {
  static validateCost(
    state: RunState | null,
    content: ContentDB | null,
    actionCards: number,
    actionBudget: number,
    money: number,
  ): ValidationResult {
    if (state === null || content === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (state.actionBudget < actionBudget) {
      return ValidationResult.failure(CardErrorCodes.ACTION_BUDGET_EXHAUSTED, {
        required: actionBudget,
        available: state.actionBudget,
      });
    }
    if (money > 0 && !state.player.canAfford(money)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: money,
        available: state.player.money(),
      });
    }
    const usable = CostPolicy.actionCardIds(state, content);
    if (usable.length < actionCards) {
      return ValidationResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        required: actionCards,
        available: usable.length,
      });
    }
    return ValidationResult.success({
      action_cards: actionCards,
      action_budget: actionBudget,
      money,
    });
  }

  static payCost(
    state: RunState | null,
    content: ContentDB | null,
    actionCards: number,
    actionBudget: number,
    money: number,
    reason: string,
  ): StateResult {
    if (state === null || content === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const usable = CostPolicy.actionCardIds(state, content);
    if (usable.length < actionCards) {
      return StateResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        required: actionCards,
        available: usable.length,
      });
    }
    if (state.actionBudget < actionBudget) {
      return StateResult.failure(CardErrorCodes.ACTION_BUDGET_EXHAUSTED);
    }
    if (money > 0) {
      const paidMoney = state.player.spendMoney(money, reason);
      if (!paidMoney.ok) {
        return paidMoney;
      }
    }
    const consumed: string[] = [];
    for (let i = 0; i < actionCards; i++) {
      const instanceId = usable[i]!;
      state.removeFromHand(instanceId);
      if (!state.actionDiscardPile.includes(instanceId)) {
        state.actionDiscardPile.push(instanceId);
      }
      const instance = state.getInstance(instanceId);
      if (instance !== null) {
        instance.zone = CardInstance.ZONE_ACTION_DISCARD;
        instance.state = CardInstance.STATE_IDLE;
        instance.placementTargetId = "";
      }
      consumed.push(instanceId);
    }
    state.spendActionBudget(actionBudget);
    return StateResult.success({
      consumed_card_ids: consumed,
      action_budget: actionBudget,
      money,
      reason,
    });
  }

  static actionCardIds(state: RunState | null, content: ContentDB | null): string[] {
    const result: string[] = [];
    if (state === null || content === null) return result;
    for (const instanceId of state.hand) {
      if (!state.isInHand(instanceId)) continue;
      const instance = state.getInstance(instanceId);
      if (instance === null) continue;
      const definition = content.getCard(instance.definitionId);
      if (definition !== null && definition.type === CardType.ACTION) {
        result.push(instanceId);
      }
    }
    return result;
  }
}
