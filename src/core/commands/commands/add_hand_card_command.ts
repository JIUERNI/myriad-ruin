// Source: Myriad_Ruin/src/core/command/commands/add_hand_card_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class AddHandCardCommand extends GameCommand {
  instanceId = "";
  reason = "";

  constructor(instanceId = "", reason = "") {
    super(CommandIds.ADD_HAND_CARD);
    this.instanceId = instanceId;
    this.reason = reason;
  }

  override configure(command: Record<string, unknown>): void {
    this.instanceId = String(command.card_instance_id ?? command.instance_id ?? "");
    this.reason = String(command.reason ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.hand === null) {
      const code = ctx.content === null
        ? CardErrorCodes.CONTENT_NOT_LOADED
        : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        instance_id: this.instanceId,
        reason: this.reason,
      });
    }
    const stateResult = ctx.hand.addCard(this.instanceId, this.reason);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }
}
