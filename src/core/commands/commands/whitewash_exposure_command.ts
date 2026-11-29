// Source: Myriad_Ruin/src/core/command/commands/whitewash_exposure_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ExposureService } from "../../rules/exposure_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class WhitewashExposureCommand extends GameCommand {
  constructor() {
    super(CommandIds.WHITEWASH_EXPOSURE);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (ctx.state.ruleConfig === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.exposure.whitewashedThisMonth) {
      return ValidationResult.failure(CardErrorCodes.WHITEWASH_LIMIT_REACHED);
    }
    if (!ctx.state.player.canAfford(ctx.state.ruleConfig.whitewashMoneyCost)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: ctx.state.ruleConfig.whitewashMoneyCost,
        available: ctx.state.player.money(),
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.state.ruleConfig === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const rules = ctx.state.ruleConfig;
    const paidMoney = ctx.state.player.spendMoney(rules.whitewashMoneyCost, "whitewash");
    if (!paidMoney.ok) {
      return CommandResult.failure(paidMoney.code, paidMoney.details);
    }
    const exposureService = new ExposureService(ctx.state, rules);
    const view = exposureService.applyFlat(
      -rules.whitewashExposureReduction,
      "whitewash",
      "city",
      "on_commit",
      "exposure_exit",
    );
    ctx.state.exposure.markWhitewashed();
    ctx.state.advanceRevision();
    ctx.state.recordEvent("exposure_whitewashed", {
      month: ctx.state.month,
      money_cost: rules.whitewashMoneyCost,
      exposure_reduction: rules.whitewashExposureReduction,
      exposure_total: view.total,
      money_left: ctx.state.player.money(),
    });
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      exposure_total: view.total,
      exposure_reduction: rules.whitewashExposureReduction,
      money_cost: rules.whitewashMoneyCost,
      money_left: ctx.state.player.money(),
    };
    return result;
  }
}
