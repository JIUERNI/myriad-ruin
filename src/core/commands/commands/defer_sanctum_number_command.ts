// Source: Myriad_Ruin/src/core/command/commands/defer_sanctum_number_command.gd

import { deepClone } from "../../gdcompat";
import { SanctumWitnessService } from "../../rules/economy/sanctum_witness_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 挪号（DATA-02）：被点名后花 5 钱把期限顺延一个月，避免「被听见」败局。 */
export class DeferSanctumNumberCommand extends GameCommand {
  constructor() {
    super(CommandIds.DEFER_SANCTUM_NUMBER);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (
      !ctx.isReady() ||
      ctx.state === null ||
      ctx.state.economy === null ||
      ctx.state.ruleConfig === null
    ) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.economy.isNamed()) {
      return ValidationResult.failure(CardErrorCodes.SANCTUM_NOT_NAMED);
    }
    const cost = ctx.state.ruleConfig.sanctumDeferCost;
    if (ctx.state.player === null || !ctx.state.player.canAfford(cost)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: cost,
        available: ctx.state.player !== null ? ctx.state.player.money() : 0,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const deferred = new SanctumWitnessService(ctx.state).deferNamed();
    if (!deferred.ok) {
      return CommandResult.failure(deferred.code, deferred.details);
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(deferred.details);
    result.details.sanctum = new SanctumWitnessService(ctx.state).view();
    return result;
  }
}
