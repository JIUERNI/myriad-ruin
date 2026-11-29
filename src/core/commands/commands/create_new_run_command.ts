// Source: Myriad_Ruin/src/core/command/commands/create_new_run_command.gd

import { RunBootstrap } from "../../app/run_bootstrap";
import { RunContextFactory } from "../../app/run_context_factory";
import { toInt } from "../../gdcompat";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 开新局：唯一「生产 ctx」而非消费 ctx 的命令。 */
export class CreateNewRunCommand extends GameCommand {
  static readonly DEFAULT_ROOT_SEED = 1;

  lineageId: string;
  rootSeed: number;
  /** 出身势力：家世只决定开局属性，势力由玩家另选（D25）。 */
  factionId: string;

  constructor(
    lineageId = "",
    rootSeed = CreateNewRunCommand.DEFAULT_ROOT_SEED,
    factionId = "",
  ) {
    super(CommandIds.CREATE_NEW_RUN);
    this.lineageId = lineageId;
    this.rootSeed = rootSeed;
    this.factionId = factionId;
  }

  /** 开新局是唯一允许跨过终局闸门的写命令：它替换整个运行态，而非推进旧局。 */
  override allowsRunEnded(): boolean {
    return true;
  }

  /** 新局替换整个运行态，不能对旧局做回滚。 */
  override requiresTransaction(): boolean {
    return false;
  }

  override guard(_ctx: GameContext): ValidationResult {
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const outcome = new RunBootstrap().build(
      this.lineageId,
      this.rootSeed,
      RunBootstrap.CONTENT_MANIFEST,
      this.factionId,
      ctx.portOptions,
    );
    if (outcome.candidate !== null) {
      RunContextFactory.fill(ctx, outcome.candidate);
    }
    if (outcome.ok) {
      ctx.pendingCandidate = outcome.candidate;
    }
    return outcome.result;
  }

  /** 字典命令入口：参数解析归本命令，不再由 GameSession 匹配分派。 */
  override configure(command: Record<string, unknown>): void {
    this.lineageId = String(command.lineage_id ?? "");
    this.rootSeed = toInt(command.seed, CreateNewRunCommand.DEFAULT_ROOT_SEED);
    if ("faction_id" in command) {
      this.factionId = String(command.faction_id ?? "");
    }
  }
}
