// Source: Myriad_Ruin/src/core/command/commands/buy_witness_command.gd

import { deepClone, maxi, toInt } from "../../gdcompat";
import { SanctumWitnessService } from "../../rules/economy/sanctum_witness_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class BuyWitnessCommand extends GameCommand {
  amount = 1;

  constructor() {
    super(CommandIds.BUY_WITNESS);
  }

  override configure(command: Record<string, unknown>): void {
    this.amount = maxi(1, toInt(command.amount, 1));
  }

  override guard(ctx: GameContext): ValidationResult {
    if (
      !ctx.isReady() ||
      ctx.state === null ||
      !ctx.state.economy ||
      ctx.state.ruleConfig === null
    ) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.economy.isSanctumActive()) {
      return ValidationResult.failure(CardErrorCodes.SANCTUM_NOT_ACTIVE);
    }
    const price = ctx.state.ruleConfig.witnessUrgentPrice;
    const total = price * this.amount;
    if (!ctx.state.player || !ctx.state.player.canAfford(total)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: total,
        available: ctx.state.player ? ctx.state.player.money() : 0,
      });
    }
    if (ctx.state.economy.witnessSegments() >= ctx.state.ruleConfig.witnessHandLimit) {
      return ValidationResult.failure(CardErrorCodes.HAND_LIMIT_REACHED, {
        reason: "witness_limit_reached",
        limit: ctx.state.ruleConfig.witnessHandLimit,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const price = state.ruleConfig!.witnessUrgentPrice;
    const paid = state.player.spendMoney(price * this.amount, "sanctum_witness_buy");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const service = new SanctumWitnessService(state);
    const bought = service.addWitness(this.amount);
    if (!bought.ok) {
      return CommandResult.failure(bought.code, bought.details);
    }
    state.advanceRevision();
    const result = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(bought.details);
    result.details.money_spent = price * this.amount;
    result.details.sanctum = service.view();
    return result;
  }
}
