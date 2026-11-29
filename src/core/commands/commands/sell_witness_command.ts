// Source: Myriad_Ruin/src/core/command/commands/sell_witness_command.gd

import { deepClone, maxi, toInt } from "../../gdcompat";
import { SanctumWitnessService } from "../../rules/economy/sanctum_witness_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class SellWitnessCommand extends GameCommand {
  amount = 1;

  constructor() {
    super(CommandIds.SELL_WITNESS);
  }

  override configure(command: Record<string, unknown>): void {
    this.amount = maxi(1, toInt(command.amount, 1));
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.economy.isSanctumActive()) {
      return ValidationResult.failure(CardErrorCodes.SANCTUM_NOT_ACTIVE);
    }
    if (ctx.state.economy.witnessSegments() < this.amount) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_CONTACTS, {
        required: this.amount,
        available: ctx.state.economy.witnessSegments(),
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const service = new SanctumWitnessService(ctx.state);
    const sold = service.sellWitness(this.amount);
    if (!sold.ok) {
      return CommandResult.failure(sold.code, sold.details);
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(sold.details);
    result.details.sanctum = service.view();
    return result;
  }
}
