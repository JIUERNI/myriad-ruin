// Source: Myriad_Ruin/src/core/command/commands/commit_location_action_command.gd

import { toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { SlotVisibility } from "../../rules/visibility/slot_visibility";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitLocationActionCommand extends GameCommand {
  cardInstanceId = "";
  locationId = "";
  slotIndex = -1;

  constructor(cardInstanceId = "", locationId = "", slotIndex = -1) {
    super(CommandIds.COMMIT_LOCATION_ACTION);
    this.cardInstanceId = cardInstanceId;
    this.locationId = locationId;
    this.slotIndex = slotIndex;
  }

  override configure(command: Record<string, unknown>): void {
    this.cardInstanceId = String(command.card_instance_id ?? "");
    this.locationId = String(command.location_id ?? "");
    this.slotIndex = toInt(command.slot_index, -1);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.placement === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const targetId = this._resolveTargetId(ctx);
    if (targetId.length === 0) {
      return CommandResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        location_id: this.locationId,
        slot_index: this.slotIndex,
      });
    }
    const stateResult = ctx.placement!.commit(this.cardInstanceId, targetId, 0, {});
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  private _resolveTargetId(ctx: GameContext): string {
    const normalizedId = this.locationId.startsWith("node.")
      ? this.locationId.slice("node.".length)
      : this.locationId;
    const expectedOwner = `node.${normalizedId}`;
    const patron =
      ctx.state !== null && Boolean(ctx.state.vision) && ctx.state.vision.isPatron("black_market");
    const intelligence =
      ctx.state !== null && Boolean(ctx.state.player)
        ? ctx.state.player.attribute("intelligence")
        : 0;
    const matchingTargets = SlotVisibility.filterTargets(
      ctx.content!.getTargets(),
      expectedOwner,
      normalizedId,
      patron,
      intelligence,
      ctx.state !== null ? ctx.state.month : 0,
    );
    if (this.slotIndex < 0 || this.slotIndex >= matchingTargets.length) {
      return "";
    }
    return String(matchingTargets[this.slotIndex]!.id);
  }
}
