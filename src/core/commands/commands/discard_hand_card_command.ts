// Source: Myriad_Ruin/src/core/command/commands/discard_hand_card_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 将手牌中的行动牌移入行动牌弃牌堆。 */
export class DiscardHandCardCommand extends GameCommand {
  instanceId: string;
  reason: string;

  constructor(instanceId = "", reason = "") {
    super(CommandIds.DISCARD_HAND_CARD);
    this.instanceId = instanceId;
    this.reason = reason;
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
        ctx.content === null
          ? CardErrorCodes.CONTENT_NOT_LOADED
          : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        instance_id: this.instanceId,
        reason: this.reason,
      });
    }
    const stateResult = ctx.hand.moveToDiscard(this.instanceId, this.reason);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  /** 字典命令入口：参数解析归本命令。 */
  override configure(command: Record<string, unknown>): void {
    this.instanceId = String(
      command.card_instance_id ?? command.instance_id ?? "",
    );
    this.reason = String(command.reason ?? "");
  }
}
