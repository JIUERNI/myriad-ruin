// Source: Myriad_Ruin/src/core/command/commands/begin_next_month_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandPipeline } from "../command_pipeline";
import type { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";
import { BeginFirstMonthCommand } from "./begin_first_month_command";
import { BeginMonthCommand } from "./begin_month_command";

export class BeginNextMonthCommand extends GameCommand {
  constructor() {
    super(CommandIds.BEGIN_NEXT_MONTH);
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
    let inner: GameCommand;
    if (ctx.state!.phase === RunState.PHASE_MONTH_REPORT) {
      inner = new BeginMonthCommand();
    } else if (ctx.state!.month === 1) {
      inner = new BeginFirstMonthCommand();
    } else {
      inner = new BeginMonthCommand();
    }
    return CommandPipeline.run(inner, ctx);
  }
}
