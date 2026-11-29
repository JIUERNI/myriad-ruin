// Source: Myriad_Ruin/src/core/command/commands/end_month_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/**
 * 月末命令：业务校验完全由 MonthFlowService.endMonth() 负责，
 * guard 只检查装配状态，不拦截阶段/成本，否则失败码与 details 会偏离既有行为。
 */
export class EndMonthCommand extends GameCommand {
  constructor() {
    super(CommandIds.END_MONTH);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.monthFlow === null || ctx.assembler === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.monthFlow === null || ctx.assembler === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const resultData = ctx.monthFlow.endMonth();
    return ctx.assembler.assemble(resultData, CommandIds.END_MONTH, eventStart);
  }
}
