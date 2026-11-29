// Source: Myriad_Ruin/src/core/command/commands/pay_interest_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class PayInterestCommand extends GameCommand {
  constructor() {
    super(CommandIds.PAY_INTEREST);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.interest === null || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.economy.isActive()) {
      return ValidationResult.failure(CardErrorCodes.INTEREST_NOT_ACTIVE);
    }
    const due = ctx.state.economy.amount();
    if (!ctx.state.player.canAfford(due)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: due,
        available: ctx.state.player.money(),
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.interest === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const paid = ctx.interest.pay();
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(paid.details);
    result.details.interest = ctx.interest.view();
    return result;
  }
}
