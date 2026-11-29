// Source: Myriad_Ruin/src/core/command/commands/commit_faction_contest_command.gd

import { deepClone } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { FactionContestService } from "../../rules/faction/faction_contest_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitFactionContestCommand extends GameCommand {
  attackerFactionId = "";
  targetFactionId = "";
  mode: string = FactionContestService.MODE_DUEL;

  constructor() {
    super(CommandIds.COMMIT_FACTION_CONTEST);
  }

  override configure(command: Record<string, unknown>): void {
    this.attackerFactionId = String(command.attacker_faction_id ?? "");
    this.targetFactionId = String(command.target_faction_id ?? "");
    this.mode = String(command.mode ?? FactionContestService.MODE_DUEL);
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
      this.attackerFactionId.length === 0 ||
      this.targetFactionId.length === 0 ||
      this.attackerFactionId === this.targetFactionId
    ) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        attacker_faction_id: this.attackerFactionId,
        target_faction_id: this.targetFactionId,
      });
    }
    if (!this._validMode(this.mode)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unsupported_contest_mode",
        mode: this.mode,
      });
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 0, 0);
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const paid = CostPolicy.payCost(state, ctx.content, 1, 0, 0, "faction_contest");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const result = new FactionContestService(state, ctx.factionDeck).contest(
      this.attackerFactionId,
      this.targetFactionId,
      this.mode,
    );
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

  private _validMode(value: string): boolean {
    return (
      value === FactionContestService.MODE_DUEL ||
      value === FactionContestService.MODE_RAID ||
      value === FactionContestService.MODE_PURGE ||
      value === FactionContestService.MODE_ANNEX
    );
  }
}
