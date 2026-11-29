// Source: Myriad_Ruin/src/core/command/commands/move_hand_card_command.gd

import { toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class MoveHandCardCommand extends GameCommand {
  instanceId = "";
  toIndex = 0;

  constructor(instanceId = "", toIndex = 0) {
    super(CommandIds.MOVE_HAND_CARD);
    this.instanceId = instanceId;
    this.toIndex = toIndex;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.hand === null) {
      const code =
        ctx.content === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        instance_id: this.instanceId,
        to_index: this.toIndex,
      });
    }
    const stateResult = ctx.hand.moveCardInHand(this.instanceId, this.toIndex);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  override configure(command: Record<string, unknown>): void {
    this.instanceId = String(command.card_instance_id ?? command.instance_id ?? "");
    this.toIndex = toInt(command.to_index, 0);
  }
}
