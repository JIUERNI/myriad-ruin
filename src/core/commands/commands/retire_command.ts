// Source: Myriad_Ruin/src/core/command/commands/retire_command.gd

import { deepClone } from "../../gdcompat";
import { EndgameService } from "../../rules/endgame/endgame_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class RetireCommand extends GameCommand {
  constructor() {
    super(CommandIds.RETIRE);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (
      ctx.state.phase !== RunState.PHASE_PLACEMENT &&
      ctx.state.phase !== RunState.PHASE_MONTH_REPORT &&
      ctx.state.phase !== RunState.PHASE_MONTH_EVENT_RESPONSE
    ) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, {
        phase: ctx.state.phase,
      });
    }
    if (ctx.state.flow.retireRequested()) {
      return ValidationResult.failure(CardErrorCodes.RETIREMENT_ALREADY_REQUESTED);
    }
    const required =
      ctx.state.ruleConfig !== null ? ctx.state.ruleConfig.retirementEvidenceRequired : 6;
    const current = ctx.state.endgame.evidenceIds().length;
    if (current < required) {
      return ValidationResult.failure(CardErrorCodes.RETIREMENT_EVIDENCE_NOT_MET, {
        required,
        current,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    ctx.state.flow.setRetireRequested(true);
    ctx.state.recordEvent("retirement_requested", {
      month: ctx.state.month,
      evidence_count: ctx.state.endgame.evidenceIds().length,
    });
    let conclusion: Record<string, unknown> = {};
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT && ctx.monthFlow !== null) {
      conclusion = ctx.monthFlow.concludeEnding(
        ctx.state.month,
        EndgameService.ENDING_RETIREMENT,
      );
    }
    ctx.state.advanceRevision();
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    const immediate = Object.keys(conclusion).length > 0;
    result.details = {
      registered: true,
      immediate,
      ending: immediate ? EndgameService.ENDING_RETIREMENT : "",
      conclusion: deepClone(conclusion),
    };
    return result;
  }
}
