// Source: Myriad_Ruin/src/core/command/commands/begin_first_month_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import type { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class BeginFirstMonthCommand extends GameCommand {
  constructor() {
    super(CommandIds.BEGIN_FIRST_MONTH);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (
      !ctx.isReady() ||
      ctx.state === null ||
      ctx.monthFlow === null ||
      ctx.assembler === null
    ) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const eventStart = ctx.state!.eventLog.size();
    const resultData = ctx.monthFlow!.beginFirstMonth();
    return ctx.assembler!.assemble(resultData, CommandIds.BEGIN_FIRST_MONTH, eventStart);
  }
}
