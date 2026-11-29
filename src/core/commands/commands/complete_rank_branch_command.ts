// Source: Myriad_Ruin/src/core/command/commands/complete_rank_branch_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CompleteRankBranchCommand extends GameCommand {
  factionId = "";
  branchId = "";

  constructor() {
    super(CommandIds.COMPLETE_RANK_BRANCH);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.branchId = String(command.branch_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || ctx.rank === null || !ctx.state.ranks) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (this.factionId.length === 0 || this.branchId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        reason: "branch_id_missing",
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const result = ctx.rank!.completeBranch(this.factionId, this.branchId);
    if (!result.ok) {
      return CommandResult.failure(result.code, result.details);
    }
    const commandResult = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = deepClone(result.details);
    return commandResult;
  }
}
