// Source: Myriad_Ruin/src/core/command/commands/commit_meditation_command.gd

import { asArray } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { ExposureService } from "../../rules/exposure_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitMeditationCommand extends GameCommand {
  constructor() {
    super(CommandIds.COMMIT_MEDITATION);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || !ctx.state.exposure) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (ctx.state.exposure.meditatedThisMonth) {
      return ValidationResult.failure(CardErrorCodes.MEDITATION_ALREADY_USED);
    }
    if (ctx.state.ruleConfig === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const needed = ctx.state.ruleConfig.meditationActionCost;
    if (ctx.state.actionBudget < needed) {
      return ValidationResult.failure(CardErrorCodes.MEDITATION_REQUIRES_FULL_MONTH, {
        required: needed,
        available: ctx.state.actionBudget,
      });
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, needed, needed, 0);
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const rules = state.ruleConfig!;
    const actionCost = rules.meditationActionCost;
    const paid = CostPolicy.payCost(
      state,
      ctx.content,
      actionCost,
      actionCost,
      0,
      "meditation",
    );
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const exposureService = new ExposureService(state, rules);
    const view = exposureService.applyFlat(
      -rules.meditationExposureReduction,
      "meditation",
      "origin",
      "on_commit",
      "exposure_exit",
    );
    state.player.applySanity(rules.meditationSanityRestore, "meditation");
    state.exposure.markMeditated();
    state.advanceRevision();
    const consumedCardIds = [...asArray(paid.details.consumed_card_ids)];
    state.recordEvent("meditation_committed", {
      month: state.month,
      action_cards: actionCost,
      exposure_reduction: rules.meditationExposureReduction,
      sanity_restore: rules.meditationSanityRestore,
      exposure_total: view.total,
      consumed_card_ids: [...consumedCardIds],
    });
    const result = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      exposure_total: view.total,
      exposure_reduction: rules.meditationExposureReduction,
      sanity: state.player.sanity(),
      consumed_card_ids: [...consumedCardIds],
    };
    return result;
  }
}
