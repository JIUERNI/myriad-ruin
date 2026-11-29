// Source: Myriad_Ruin/src/core/command/commands/promote_rank_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class PromoteRankCommand extends GameCommand {
  factionId = "";

  constructor() {
    super(CommandIds.PROMOTE_RANK);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.rank === null || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (this.factionId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: this.factionId,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.rank === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const promoted = ctx.rank.promote(this.factionId);
    if (!promoted.ok) {
      return CommandResult.failure(promoted.code, promoted.details);
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(promoted.details);
    result.details.ranks = ctx.rank.view();
    return result;
  }
}
