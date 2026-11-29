// Source: Myriad_Ruin/src/core/command/commands/advance_person_quest_command.gd

import { deepClone } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { PersonQuestService } from "../../rules/person/person_quest_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class AdvancePersonQuestCommand extends GameCommand {
  personId = "";
  factionId = "";
  pathIndex = -1;

  constructor() {
    super(CommandIds.ADVANCE_PERSON_QUEST);
  }

  override configure(command: Record<string, unknown>): void {
    this.personId = String(command.person_id ?? "");
    this.factionId = String(command.faction_id ?? "");
    const rawPath = command.path_index;
    this.pathIndex = typeof rawPath === "number" ? Math.trunc(rawPath) : -1;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || !ctx.state.persons) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    const verdict = new PersonQuestService(ctx.state).canAdvance(this.personId, this.pathIndex);
    if (verdict.ok !== true) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, verdict);
    }
    if (this.factionId.length > 0) {
      const entry = ctx.state.persons.entry(this.personId);
      if (String(entry.faction_id ?? "") !== this.factionId) {
        return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
          reason: "person_not_in_faction",
          faction_id: this.factionId,
        });
      }
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 0, 1);
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const paid = CostPolicy.payCost(state, ctx.content, 1, 0, 1, "person_quest");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const result = new PersonQuestService(state).advance(this.personId, this.pathIndex);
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
