// Source: Myriad_Ruin/src/core/command/commands/cast_spell_command.gd

import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../../rules/error_codes";
import { CardType } from "../../content/card_context_enum";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 术法：炼一张牌成术。借命全局一次（理智 -2，下一次判定必过）；换脸炼暗牌、暴露 -10。 */
export class CastSpellCommand extends GameCommand {
  static readonly BORROW_LIFE = "borrow_life";
  static readonly FACE_SHIFT = "face_shift";
  static readonly BORROW_LIFE_SANITY_COST = 2;
  static readonly FACE_SHIFT_REDUCTION = 10;
  static readonly FLAG_USED = "spell_borrow_life_used";
  static readonly FLAG_PENDING = "spell_borrow_life_pending";

  spellId = CastSpellCommand.BORROW_LIFE;
  cardInstanceId = "";

  constructor() {
    super(CommandIds.CAST_SPELL);
  }

  override configure(command: Record<string, unknown>): void {
    this.spellId = String(command.spell_id ?? CastSpellCommand.BORROW_LIFE);
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || ctx.content === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE, { phase: ctx.state.phase });
    }
    if (this.cardInstanceId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: "missing_card" });
    }
    const instance = ctx.state.getInstance(this.cardInstanceId);
    if (instance === null || !ctx.state.isInHand(this.cardInstanceId)) {
      return ValidationResult.failure(CardErrorCodes.NOT_IN_HAND);
    }
    const card = ctx.content.getCard(instance.definitionId);
    if (card === null) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_FOUND);
    }
    if (this.spellId === CastSpellCommand.BORROW_LIFE) {
      if (ctx.state.flags[CastSpellCommand.FLAG_USED] === true) {
        return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: "borrow_life_used" });
      }
      if (String(card.type) !== String(CardType.ACTION)) {
        return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, { reason: "requires_action_card" });
      }
      if (ctx.state.player.sanity() <= CastSpellCommand.BORROW_LIFE_SANITY_COST) {
        return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: "sanity_too_low" });
      }
    } else if (this.spellId === CastSpellCommand.FACE_SHIFT) {
      if (String(card.type) !== String(CardType.DARK)) {
        return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, { reason: "requires_dark_card" });
      }
    } else {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: "unknown_spell" });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const state = ctx.state!;
    const eventStart = state.eventLog.size();
    const details: Record<string, unknown> = { spell_id: this.spellId, card_instance_id: this.cardInstanceId };
    const instance = state.getInstance(this.cardInstanceId);
    state.removeFromHand(this.cardInstanceId);
    if (instance !== null) {
      instance.state = CardInstance.STATE_DESTROYED;
      instance.zone = CardInstance.ZONE_DESTROYED;
    }
    if (this.spellId === CastSpellCommand.BORROW_LIFE) {
      state.player.applySanity(-CastSpellCommand.BORROW_LIFE_SANITY_COST, "spell_borrow_life");
      state.flags[CastSpellCommand.FLAG_USED] = true;
      state.flags[CastSpellCommand.FLAG_PENDING] = true;
      details.sanity_cost = CastSpellCommand.BORROW_LIFE_SANITY_COST;
      details.pending_check_auto_pass = true;
    } else {
      ctx.exposure?.applyFlat(-CastSpellCommand.FACE_SHIFT_REDUCTION, "spell_face_shift", "", "on_commit", "spell");
      details.exposure_reduction = CastSpellCommand.FACE_SHIFT_REDUCTION;
    }
    state.advanceRevision();
    state.recordEvent("spell_cast", { ...details });
    const result = CommandResult.success(state.revision, state.eventLog.getEventsFrom(eventStart));
    result.details = details;
    return result;
  }
}
