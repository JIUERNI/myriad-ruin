// Source: Myriad_Ruin/src/core/command/commands/relocate_card_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class RelocateCardCommand extends GameCommand {
  instanceId = "";
  targetId = "";

  constructor(instanceId = "", targetId = "") {
    super(CommandIds.RELOCATE_CARD);
    this.instanceId = instanceId;
    this.targetId = targetId;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.placement === null) {
      const code =
        ctx.content === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        instance_id: this.instanceId,
        target_id: this.targetId,
      });
    }
    const stateResult = ctx.placement.relocate(this.instanceId, this.targetId);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  override configure(command: Record<string, unknown>): void {
    this.instanceId = String(command.card_instance_id ?? command.instance_id ?? "");
    this.targetId = String(command.target_id ?? "");
  }
}
