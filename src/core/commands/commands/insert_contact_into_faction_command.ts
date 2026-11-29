// Source: Myriad_Ruin/src/core/command/commands/insert_contact_into_faction_command.gd

import { CardType } from "../../content/card_context_enum";
import { toInt } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class InsertContactIntoFactionCommand extends GameCommand {
  factionId = "";
  cardInstanceId = "";

  constructor() {
    super(CommandIds.INSERT_CONTACT_INTO_FACTION);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.ranks.canInsertContact()) {
      return ValidationResult.failure(CardErrorCodes.CONTACT_INSERT_LOCKED, {
        faction_id: this.factionId,
        reason: "rank_locked",
      });
    }
    if (ctx.state.getFactionDeck(this.factionId) === null) {
      return ValidationResult.failure(CardErrorCodes.CONTACT_INSERT_LOCKED, {
        faction_id: this.factionId,
        reason: "deck_unavailable",
      });
    }
    if (this._findContact(ctx).length === 0) {
      return ValidationResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        required: 1,
        available: 0,
      });
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 1, 0);
  }

  private _findContact(ctx: GameContext): string {
    if (ctx.state === null || ctx.content === null) return "";
    if (this.cardInstanceId.length > 0 && ctx.state.isInHand(this.cardInstanceId)) {
      return this.cardInstanceId;
    }
    for (const instanceId of ctx.state.hand) {
      const instance = ctx.state.getInstance(instanceId);
      if (instance === null) continue;
      const definition = ctx.content.getCard(instance.definitionId);
      if (
        definition !== null &&
        (definition.type === CardType.PERSON || definition.type === CardType.CONTACT)
      ) {
        return instanceId;
      }
    }
    return "";
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const contactId = this._findContact(ctx);
    if (contactId.length === 0) {
      return CommandResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND);
    }
    const paid = CostPolicy.payCost(ctx.state, ctx.content, 1, 1, 0, "contact_insert");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    ctx.state.removeFromHand(contactId);
    const contact = ctx.state.getInstance(contactId);
    if (contact !== null) {
      contact.state = CardInstance.STATE_DESTROYED;
      contact.zone = CardInstance.ZONE_DESTROYED;
      contact.placementTargetId = "";
    }
    const deck = ctx.state.getFactionDeck(this.factionId);
    if (deck === null) {
      return CommandResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        faction_id: this.factionId,
      });
    }
    const powerBonus =
      ctx.state.ruleConfig !== null ? ctx.state.ruleConfig.factionPowerContactInsertBonus : 5;
    const powerResult = deck.condition.applyPower(
      powerBonus,
      "contact_insert",
      ctx.state.month,
    );
    ctx.state.advanceRevision();
    ctx.state.recordEvent("contact_inserted_into_faction", {
      month: ctx.state.month,
      faction_id: this.factionId,
      instance_id: contactId,
      power_after: deck.condition.power(),
    });
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      instance_id: contactId,
      power_bonus: powerBonus,
      power_after: toInt(powerResult.details.to, 0),
      action_card_cost: 1,
    };
    return result;
  }
}
