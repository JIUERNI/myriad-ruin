// Source: Myriad_Ruin/src/core/command/commands/commit_faction_operation_command.gd

import { deepClone } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { FactionContestService } from "../../rules/faction/faction_contest_service";
import { FactionOperationService } from "../../rules/faction/faction_operation_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitFactionOperationCommand extends GameCommand {
  operationId = "";
  attackerFactionId = "";
  targetFactionId = "";

  constructor() {
    super(CommandIds.COMMIT_FACTION_OPERATION);
  }

  override configure(command: Record<string, unknown>): void {
    this.operationId = String(command.operation_id ?? "");
    this.attackerFactionId = String(command.attacker_faction_id ?? "");
    this.targetFactionId = String(command.target_faction_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (
      !ctx.isReady() ||
      ctx.state === null ||
      Object.keys(ctx.state.factionDecks).length === 0
    ) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (
      this.targetFactionId.length === 0 ||
      ctx.state.getFactionDeck(this.targetFactionId) === null
    ) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        target_faction_id: this.targetFactionId,
      });
    }
    const operation = new FactionOperationService(
      ctx.state,
      ctx.factionDeck,
      new FactionContestService(ctx.state, ctx.factionDeck),
    );
    const verdict = operation.canPerform(this.operationId, this.targetFactionId);
    if (!verdict.ok) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, verdict);
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 0, 0);
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const paid = CostPolicy.payCost(state, ctx.content, 1, 0, 0, "faction_operation");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const operation = new FactionOperationService(
      state,
      ctx.factionDeck,
      new FactionContestService(state, ctx.factionDeck),
    );
    const resolved = operation.perform(
      this.attackerFactionId,
      this.targetFactionId,
      this.operationId,
    );
    if (!resolved.ok) {
      return CommandResult.failure(resolved.code, resolved.details);
    }
    const result = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(resolved.details);
    return result;
  }
}
