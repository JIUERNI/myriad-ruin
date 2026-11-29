// Source: Myriad_Ruin/src/core/command/commands/counter_b_line_takeover_command.gd

import { deepClone } from "../../gdcompat";
import { BLineTakeoverService } from "../../rules/endgame/b_line_takeover_service";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 对付 B 线「罪状」接管：证据链或声望足够时清空压力。 */
export class CounterBLineTakeoverCommand extends GameCommand {
  constructor() {
    super(CommandIds.COUNTER_B_LINE_TAKEOVER);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || ctx.state.endgame === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (ctx.state.endgame.takeoverPressure() <= 0) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "no_takeover_pressure",
      });
    }
    const evidence = ctx.state.endgame.evidenceIds().length;
    const reputation =
      ctx.state.player !== null ? ctx.state.player.attribute("reputation") : 0;
    if (
      evidence < BLineTakeoverService.COUNTER_EVIDENCE_REQUIRED &&
      reputation < BLineTakeoverService.COUNTER_REPUTATION_REQUIRED
    ) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "requires_evidence_or_reputation",
        evidence,
        reputation,
      });
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 0, 0);
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const paid = CostPolicy.payCost(
      ctx.state,
      ctx.content,
      1,
      0,
      0,
      "counter_b_line_takeover",
    );
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const result = new BLineTakeoverService(ctx.state).counter();
    if (!result.ok) {
      return CommandResult.failure(result.code, result.details);
    }
    const commandResult = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = deepClone(result.details);
    return commandResult;
  }
}
