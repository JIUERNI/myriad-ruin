// Source: Myriad_Ruin/src/core/command/commands/sort_hand_command.gd

import { toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class SortHandCommand extends GameCommand {
  mode = 0;

  constructor(mode = 0) {
    super(CommandIds.SORT_HAND);
    this.mode = mode;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.hand === null) {
      const code =
        ctx.content === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, { mode: this.mode });
    }
    const stateResult = ctx.hand.sortHand(this.mode);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  override configure(command: Record<string, unknown>): void {
    this.mode = toInt(command.mode, 0);
  }
}
