// Source: Myriad_Ruin/src/core/command/commands/sect_tournament_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { SectTournamentService } from "../../rules/faction/sect_tournament_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/**
 * 宗门大比（青段，旧律山门）：开始 / 打一段 / 贿赂 / 举报 / 拖 / 塞暗牌。
 *
 * 2026-11-28：Web 之前只有 service 没有命令（Godot 侧 PR #24 已补），
 * 所以玩家点不到。这里按 .gd 一对一搬过来。
 */
export class SectTournamentCommand extends GameCommand {
  action = "stage";
  tiers = 1;
  instanceId = "";

  static readonly ACTIONS = [
    "start",
    "stage",
    "bribe",
    "report",
    "postpone",
    "dark_override",
  ];

  constructor() {
    super(CommandIds.SECT_TOURNAMENT);
  }

  override configure(command: Record<string, unknown>): void {
    this.action = typeof command.action === "string" ? command.action : "stage";
    this.instanceId = typeof command.instance_id === "string" ? command.instance_id : "";
    const t = Number(command.tiers ?? 1);
    this.tiers = Number.isFinite(t) ? Math.max(1, Math.trunc(t)) : 1;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, {
        phase: ctx.state.phase,
      });
    }
    if (!SectTournamentCommand.ACTIONS.includes(this.action)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unknown_action",
        action: this.action,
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
    const service = new SectTournamentService(
      state,
      ctx.factionDeck,
      ctx.content,
    );

    let outcome;
    switch (this.action) {
      case "start":
        outcome = service.start();
        break;
      case "bribe":
        outcome = service.bribeJudge(this.tiers);
        break;
      case "report":
        outcome = service.reportOpponent();
        break;
      case "postpone":
        outcome = service.postpone(this.instanceId);
        break;
      case "dark_override":
        outcome = service.attemptStage(SectTournamentService.PATH_DARK_OVERRIDE, {
          path: SectTournamentService.PATH_DARK_OVERRIDE,
        });
        break;
      default:
        outcome = service.attemptStage(SectTournamentService.PATH_HARD_FIGHT, {
          path: SectTournamentService.PATH_HARD_FIGHT,
        });
    }
    if (!outcome.ok) {
      return CommandResult.failure(outcome.code, outcome.details);
    }
    state.advanceRevision();
    const result = CommandResult.success(
      state.revision,
      state.eventLog.getEventsFrom(eventStart),
    );
    result.details = deepClone((outcome.details ?? {}) as Record<string, unknown>);
    result.details.tournament = {
      status: service.status(),
      stage: service.currentStage(),
    };
    return result;
  }
}
