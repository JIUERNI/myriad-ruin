// Source: Myriad_Ruin/src/core/command/commands/substitute_person_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/**
 * 人物顶替（2026-11-28）：让派驻出去的人替你去干一个槽，**不花你的行动牌**，每人每月一次。
 *
 * 规则出自《人物与支线 v2.3》A.2：
 * 「他在人事槽里，每月可以替你执行一次他干得来的那个槽。」
 */
export class SubstitutePersonCommand extends GameCommand {
  personInstanceId = "";
  targetId = "";

  constructor() {
    super(CommandIds.SUBSTITUTE_PERSON);
  }

  override configure(command: Record<string, unknown>): void {
    this.personInstanceId = String(command.person_instance_id ?? "");
    this.targetId = String(command.target_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || ctx.placement === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, { phase: ctx.state.phase });
    }
    if (this.personInstanceId.length === 0 || this.targetId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "missing_person_or_target",
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state;
    if (state === null || ctx.placement === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const instance = state.getInstance(this.personInstanceId);
    if (instance === null) {
      return CommandResult.failure(CardErrorCodes.CARD_NOT_FOUND, {
        instance_id: this.personInstanceId,
      });
    }
    // 这人这个月已经替你干过一次了
    if (state.persons !== null) {
      const entry = state.persons.entry(this.personInstanceId);
      if (entry !== null && Number(entry.substitute_used_month ?? -1) === state.month) {
        return CommandResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
          reason: "person_already_substituted_this_month",
          person_instance_id: this.personInstanceId,
          month: state.month,
        });
      }
    }
    const eventStart = state.eventLog.size();
    const result = ctx.placement.commit(this.personInstanceId, this.targetId, 0, {
      actor_person_id: this.personInstanceId,
      substitute_person: true,
    });
    if (!result.ok) {
      return CommandResult.failure(result.code, result.details);
    }
    if (state.persons !== null) {
      state.persons.markSubstituteUsed(this.personInstanceId, state.month);
    }
    const commandResult = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = {
      ...(result.details ?? {}),
      substitute_person_instance_id: this.personInstanceId,
      target_id: this.targetId,
      substitute_used_month: state.month,
    };
    return commandResult;
  }
}
