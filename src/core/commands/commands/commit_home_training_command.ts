// Source: Myriad_Ruin/src/core/command/commands/commit_home_training_command.gd

import { deepClone } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { HomeTrainingService } from "../../rules/rank/home_training_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitHomeTrainingCommand extends GameCommand {
  factionId = "";
  trainingId = "";

  constructor() {
    super(CommandIds.COMMIT_HOME_TRAINING);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.trainingId = String(command.training_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || !ctx.state.vision) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    const service = new HomeTrainingService(ctx.state, ctx.exposure);
    if (!service.isOrigin(this.factionId)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "training_requires_origin_faction",
        faction_id: this.factionId,
      });
    }
    if (!HomeTrainingService.TRAININGS.includes(this.trainingId)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unknown_training",
        training_id: this.trainingId,
      });
    }
    return CostPolicy.validateCost(
      ctx.state,
      ctx.content,
      1,
      0,
      service.moneyCost(this.trainingId),
    );
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const service = new HomeTrainingService(state, ctx.exposure);
    const paid = CostPolicy.payCost(
      state,
      ctx.content,
      1,
      0,
      service.moneyCost(this.trainingId),
      "home_training",
    );
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const result = service.train(this.factionId, this.trainingId);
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
