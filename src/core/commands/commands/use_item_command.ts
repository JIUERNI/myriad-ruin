// Source: Myriad_Ruin/src/core/command/commands/use_item_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ItemUseService } from "../../rules/rank/item_use_service";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class UseItemCommand extends GameCommand {
  cardInstanceId = "";

  constructor() {
    super(CommandIds.USE_ITEM);
  }

  override configure(command: Record<string, unknown>): void {
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.effects === null || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (this.cardInstanceId.length === 0 || !ctx.state.isInHand(this.cardInstanceId)) {
      return ValidationResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        instance_id: this.cardInstanceId,
      });
    }
    const service = new ItemUseService(ctx.state, ctx.content);
    if (service.useEffects(this.cardInstanceId).length === 0) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "item_has_no_use_effects",
        instance_id: this.cardInstanceId,
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.effects === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const service = new ItemUseService(ctx.state, ctx.content);
    const refs = service.useEffects(this.cardInstanceId);
    const context: Record<string, unknown> = {
      run_state: ctx.state,
      content_db: ctx.content,
      faction_deck_service: ctx.factionDeck,
      hand_service: ctx.hand,
      exposure_service: ctx.exposure,
      month: ctx.state.month,
    };
    const results = ctx.effects.resolve(refs, context, "success");
    for (const result of results) {
      if (!result.applied) {
        return CommandResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
          reason: String(result.reason ?? "item_effect_failed"),
          effect_id: String(result.effect_id ?? ""),
        });
      }
    }
    const consumed = service.consume(this.cardInstanceId);
    if (!consumed.ok) {
      return CommandResult.failure(consumed.code, consumed.details);
    }
    const commandResult = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    commandResult.details = {
      instance_id: this.cardInstanceId,
      effects: deepClone(results),
    };
    return commandResult;
  }
}
