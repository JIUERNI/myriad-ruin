// Source: Myriad_Ruin/src/core/command/commands/train_person_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { HomeTrainingService } from "../../rules/rank/home_training_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/**
 * 练人物（2026-11-28）：跟主角走同一套修炼流程。
 *
 * 主角在自家宗门练：体魄 / 智力 / 仙术 / 声望，各花 1 张行动牌。
 * 人物也一样——把他放进修炼槽，花 1 张行动牌，属性 +1。
 * 差别只有一个：练的是他，不是你。
 */
export class TrainPersonCommand extends GameCommand {
  personInstanceId = "";
  trainingId = HomeTrainingService.TRAIN_EXERCISE;
  factionId = "";

  constructor() {
    super(CommandIds.TRAIN_PERSON);
  }

  override configure(command: Record<string, unknown>): void {
    this.personInstanceId = String(command.person_instance_id ?? "");
    this.trainingId = String(command.training_id ?? HomeTrainingService.TRAIN_EXERCISE);
    this.factionId = String(command.faction_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || !ctx.state.vision) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, { phase: ctx.state.phase });
    }
    if (!HomeTrainingService.TRAININGS.includes(this.trainingId)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unknown_training",
        training_id: this.trainingId,
      });
    }
    if (this.personInstanceId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "missing_person",
      });
    }
    if (ctx.state.actionBudget < 1) {
      return ValidationResult.failure(CardErrorCodes.ACTION_BUDGET_EXHAUSTED, {
        available: ctx.state.actionBudget,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state;
    if (state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = state.eventLog.size();
    const training = new HomeTrainingService(state, ctx.exposure);
    const result = training.trainPerson(
      this.factionId,
      this.personInstanceId,
      this.trainingId,
    );
    if (!result.ok) {
      return CommandResult.failure(result.code, result.details);
    }
    const commandResult = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = {
      ...(result.details ?? {}),
      person_instance_id: this.personInstanceId,
      training_id: this.trainingId,
    };
    return commandResult;
  }
}
