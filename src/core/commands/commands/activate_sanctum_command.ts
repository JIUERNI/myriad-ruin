// Source: Myriad_Ruin/src/core/command/commands/activate_sanctum_command.gd

import { deepClone } from "../../gdcompat";
import { SanctumWitnessService } from "../../rules/economy/sanctum_witness_service";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class ActivateSanctumCommand extends GameCommand {
  constructor() {
    super(CommandIds.ACTIVATE_SANCTUM);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || !ctx.state.economy) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (ctx.state.economy.isSanctumActive()) {
      return ValidationResult.failure(CardErrorCodes.SANCTUM_ALREADY_ACTIVE);
    }
    if (
      !ctx.state.ranks ||
      !ctx.state.ranks.hasPermission("data_sanctum", "sanctum_contract")
    ) {
      return ValidationResult.failure(CardErrorCodes.SANCTUM_CONTRACT_LOCKED, {
        required_permission: "sanctum_contract",
        faction_id: "data_sanctum",
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const service = new SanctumWitnessService(state);
    const activated = service.activate();
    if (!activated.ok) {
      return CommandResult.failure(activated.code, activated.details);
    }
    state.advanceRevision();
    const result = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(activated.details);
    result.details.sanctum = service.view();
    return result;
  }
}
