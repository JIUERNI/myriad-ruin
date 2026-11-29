// Source: Myriad_Ruin/src/core/command/commands/commit_card_command.gd

import { deepClone, isPlainObject } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitCardCommand extends GameCommand {
  instanceId = "";
  targetId = "";
  context: Record<string, unknown> = {};

  constructor(
    instanceId = "",
    targetId = "",
    context: Record<string, unknown> = {},
  ) {
    super(CommandIds.COMMIT_CARD);
    this.instanceId = instanceId;
    this.targetId = targetId;
    this.context = deepClone(context);
  }

  override configure(command: Record<string, unknown>): void {
    this.instanceId = String(command.card_instance_id ?? command.instance_id ?? "");
    this.targetId = String(command.target_id ?? "");
    const rawContext = command.context;
    this.context = isPlainObject(rawContext) ? deepClone(rawContext) : {};
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.placement === null) {
      const code = ctx.content === null
        ? CardErrorCodes.CONTENT_NOT_LOADED
        : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        instance_id: this.instanceId,
        target_id: this.targetId,
      });
    }
    const stateResult = ctx.placement.commit(this.instanceId, this.targetId, 0, this.context);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }
}
