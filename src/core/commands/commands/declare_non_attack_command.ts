// Source: Myriad_Ruin/src/core/command/commands/declare_non_attack_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 非攻（END-01~06）：唯一通关入口。发动即终局。 */
export class DeclareNonAttackCommand extends GameCommand {
  /** 默认把手上暗牌/人物卡一次性投入；false 时只用已投入的账本结算（UI 预览用）。 */
  commitHandCards = true;

  constructor() {
    super(CommandIds.DECLARE_NON_ATTACK);
  }

  override configure(command: Record<string, unknown>): void {
    this.commitHandCards =
      command.commit_hand_cards === undefined
        ? true
        : Boolean(command.commit_hand_cards);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (
      !ctx.isReady() ||
      ctx.state === null ||
      ctx.nonAttack === null ||
      ctx.state.endgame === null
    ) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, {
        phase: ctx.state.phase,
      });
    }
    return ctx.nonAttack.canDeclare();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.nonAttack === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const resolved = ctx.nonAttack.declareAndResolve(this.commitHandCards);
    if (!resolved.ok) {
      return CommandResult.failure(resolved.code, resolved.details);
    }
    const ending = String(resolved.details.ending ?? "");
    let conclusion: Record<string, unknown> = {};
    if (ctx.monthFlow !== null) {
      conclusion = ctx.monthFlow.concludeEnding(ctx.state.month, ending);
    } else {
      ctx.state.markRunEnded(ending);
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone(resolved.details);
    result.details.conclusion = deepClone(conclusion);
    return result;
  }
}
