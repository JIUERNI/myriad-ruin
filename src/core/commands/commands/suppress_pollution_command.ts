// Source: Myriad_Ruin/src/core/command/commands/suppress_pollution_command.gd

import { toInt } from "../../gdcompat";
import { CostPolicy } from "../../rules/cost_policy";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class SuppressPollutionCommand extends GameCommand {
  static readonly POLLUTION_CEILING = 60;
  static readonly SUPPRESSION_AMOUNT = 10;

  factionId = "";

  constructor() {
    super(CommandIds.SUPPRESS_POLLUTION);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (!ctx.state.ranks.canSuppress(this.factionId)) {
      return ValidationResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: this.factionId,
        reason: "rank_locked",
      });
    }
    const deck = ctx.state.getFactionDeck(this.factionId);
    if (deck === null || deck.collapsed) {
      return ValidationResult.failure(CardErrorCodes.SUPPRESS_POLLUTION_TOO_HIGH, {
        faction_id: this.factionId,
        reason: "deck_unavailable",
      });
    }
    if (deck.pollution >= SuppressPollutionCommand.POLLUTION_CEILING) {
      return ValidationResult.failure(CardErrorCodes.SUPPRESS_POLLUTION_TOO_HIGH, {
        faction_id: this.factionId,
        pollution: deck.pollution,
        ceiling: SuppressPollutionCommand.POLLUTION_CEILING,
      });
    }
    return CostPolicy.validateCost(ctx.state, ctx.content, 1, 1, 1);
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const paid = CostPolicy.payCost(ctx.state, ctx.content, 1, 1, 1, "suppress_pollution");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    const deck = ctx.state.getFactionDeck(this.factionId);
    if (deck === null) {
      return CommandResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        faction_id: this.factionId,
      });
    }
    const suppressed = deck.condition.suppressPollution(
      SuppressPollutionCommand.SUPPRESSION_AMOUNT,
    );
    ctx.state.suppressCounts[this.factionId] = (ctx.state.suppressCounts[this.factionId] ?? 0) + 1;
    ctx.state.advanceRevision();
    ctx.state.recordEvent("pollution_suppressed", {
      month: ctx.state.month,
      faction_id: this.factionId,
      before: toInt(suppressed.details.before, 0),
      after: toInt(suppressed.details.after, 0),
      money_cost: 1,
      action_card_cost: 1,
    });
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      pollution_before: toInt(suppressed.details.before, 0),
      pollution_after: toInt(suppressed.details.after, 0),
      amount: Math.abs(toInt(suppressed.details.delta, 0)),
      money_cost: 1,
      action_card_cost: 1,
    };
    return result;
  }
}
