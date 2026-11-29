// Source: Myriad_Ruin/src/core/command/game_command.gd

import { CardErrorCodes } from "../rules/error_codes";
import { ValidationResult } from "../state/validation_result";
import { CommandResult } from "./command_result";
import type { GameContext } from "./game_context";

export class GameCommand {
  id = "";

  constructor(id = "") {
    this.id = id;
  }

  configure(_command: Record<string, unknown>): void {
    // Parameter parsing is handled by subclasses.
  }

  allowsRunEnded(): boolean {
    return false;
  }

  requiresTransaction(): boolean {
    return true;
  }

  guard(_ctx: GameContext): ValidationResult {
    return ValidationResult.success();
  }

  execute(_ctx: GameContext): CommandResult {
    return CommandResult.failure(CardErrorCodes.UNKNOWN_COMMAND, { command: this.id });
  }
}
