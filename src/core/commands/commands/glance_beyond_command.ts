// Source: Myriad_Ruin/src/core/command/commands/glance_beyond_command.gd

import { deepClone } from "../../gdcompat";
import { EndgameActionService } from "../../rules/endgame/endgame_action_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class GlanceBeyondCommand extends GameCommand {
  constructor() {
    super(CommandIds.GLANCE_BEYOND);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (ctx.state.endgame.glanceUsed()) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "glance_already_used",
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const result = new EndgameActionService(ctx.state).glanceBeyond();
    if (!result.ok) {
      return CommandResult.failure(result.code, result.details);
    }
    const commandResult = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = deepClone(result.details);
    return commandResult;
  }
}
