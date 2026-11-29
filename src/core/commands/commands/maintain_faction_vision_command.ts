// Source: Myriad_Ruin/src/core/command/commands/maintain_faction_vision_command.gd

import { CardType } from "../../content/card_context_enum";
import { asDict, isPlainObject, toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class MaintainFactionVisionCommand extends GameCommand {
  static readonly ACTION_COST = 1;
  static readonly MONEY_COST = 1;

  factionId = "";
  cardInstanceId = "";

  constructor(factionId = "", cardInstanceId = "") {
    super(CommandIds.MAINTAIN_FACTION_VISION);
    this.factionId = factionId;
    this.cardInstanceId = cardInstanceId;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.vision === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.vision === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return this._finishFailure(ctx, CardErrorCodes.WRONG_PHASE, {}, eventStart);
    }
    if (this.factionId.length === 0) {
      return this._finishFailure(ctx, CardErrorCodes.TARGET_NOT_FOUND, {}, eventStart);
    }
    if (ctx.state.getFactionDeck(this.factionId) === null) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.TARGET_NOT_FOUND,
        { faction_id: this.factionId },
        eventStart,
      );
    }
    if (!this._factionVisible(ctx, this.factionId)) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.TARGET_HIDDEN,
        { faction_id: this.factionId },
        eventStart,
      );
    }
    if (ctx.state.vision.originFaction() === this.factionId) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.CARD_NOT_ALLOWED,
        { faction_id: this.factionId, reason: "origin_faction_always_visible" },
        eventStart,
      );
    }
    const instanceId = this._resolveActionCard(ctx);
    if (instanceId.length === 0) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.HAND_CARD_NOT_FOUND,
        { faction_id: this.factionId, reason: "no_action_card" },
        eventStart,
      );
    }
    if (ctx.state.actionBudget < MaintainFactionVisionCommand.ACTION_COST) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.ACTION_BUDGET_EXHAUSTED,
        { faction_id: this.factionId },
        eventStart,
      );
    }
    if (!ctx.state.player.canAfford(MaintainFactionVisionCommand.MONEY_COST)) {
      return this._finishFailure(
        ctx,
        CardErrorCodes.NOT_ENOUGH_MONEY,
        { faction_id: this.factionId },
        eventStart,
      );
    }

    const instance = ctx.state.getInstance(instanceId);
    ctx.state.removeFromHand(instanceId);
    if (!ctx.state.actionDiscardPile.includes(instanceId)) {
      ctx.state.actionDiscardPile.push(instanceId);
    }
    if (instance !== null) {
      instance.zone = CardInstance.ZONE_ACTION_DISCARD;
      instance.state = CardInstance.STATE_IDLE;
      instance.placementTargetId = "";
    }
    ctx.state.actionBudget -= MaintainFactionVisionCommand.ACTION_COST;
    ctx.state.player.spendMoney(
      MaintainFactionVisionCommand.MONEY_COST,
      `maintain_faction_vision:${this.factionId}`,
    );
    const maintained = ctx.vision.maintain(this.factionId);
    if (!maintained.ok) {
      return this._finishFailure(
        ctx,
        String(maintained.code ?? "VISION_MAINTAIN_FAILED"),
        maintained,
        eventStart,
      );
    }
    ctx.state.advanceRevision();
    const untilMonth = toInt(maintained.until_month, ctx.state.month + 1);
    ctx.state.recordEvent("faction_vision_maintained", {
      month: ctx.state.month,
      faction_id: this.factionId,
      until_month: untilMonth,
      card_instance_id: instanceId,
      action_cost: MaintainFactionVisionCommand.ACTION_COST,
      money_cost: MaintainFactionVisionCommand.MONEY_COST,
    });
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      until_month: untilMonth,
      action_cost: MaintainFactionVisionCommand.ACTION_COST,
      money_cost: MaintainFactionVisionCommand.MONEY_COST,
      card_instance_id: instanceId,
    };
    return result;
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }

  private _factionVisible(ctx: GameContext, targetFactionId: string): boolean {
    if (ctx.vision !== null && ctx.vision.isVisible(targetFactionId)) {
      return true;
    }
    const unlockedValue = ctx.state?.flags[FlowState.KEY_UNLOCKED_FACTIONS];
    if (isPlainObject(unlockedValue)) {
      return Boolean(asDict(unlockedValue)[targetFactionId]);
    }
    return false;
  }

  private _resolveActionCard(ctx: GameContext): string {
    if (ctx.state === null) return "";
    if (this.cardInstanceId.length > 0) {
      return this._actionCardIfValid(ctx, this.cardInstanceId);
    }
    for (const instanceId of ctx.state.hand) {
      const resolved = this._actionCardIfValid(ctx, instanceId);
      if (resolved.length > 0) {
        return resolved;
      }
    }
    return "";
  }

  private _actionCardIfValid(ctx: GameContext, instanceId: string): string {
    if (ctx.state === null || ctx.content === null || !ctx.state.isInHand(instanceId)) {
      return "";
    }
    const instance = ctx.state.getInstance(instanceId);
    if (instance === null) return "";
    const definition = ctx.content.getCard(instance.definitionId);
    if (definition === null || definition.type !== CardType.ACTION) return "";
    return instanceId;
  }

  private _finishFailure(
    ctx: GameContext,
    code: string,
    details: Record<string, unknown>,
    eventStart: number,
  ): CommandResult {
    const result = CommandResult.failure(code, details);
    result.revision = ctx.state !== null ? ctx.state.revision : 0;
    result.events = ctx.state !== null ? ctx.state.eventLog.getEventsFrom(eventStart) : [];
    return result;
  }
}
