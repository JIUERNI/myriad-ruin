// Source: Myriad_Ruin/src/core/command/commands/manage_industry_command.gd

import { deepClone } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { RankState } from "../../state/rank_state";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class ManageIndustryCommand extends GameCommand {
  factionId = "";
  industryId = "";

  constructor() {
    super(CommandIds.MANAGE_INDUSTRY);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.industryId = String(command.industry_id ?? "industry.local");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (this.factionId.length === 0 || ctx.state.getFactionDeck(this.factionId) === null) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        faction_id: this.factionId,
      });
    }
    if (ctx.state.ranks.tier(this.factionId) < RankState.TIER_VERMILION) {
      return ValidationResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: this.factionId,
        reason: "industry_requires_vermilion",
      });
    }
    if (ctx.state.industry.hasIndustry(this.factionId)) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        faction_id: this.factionId,
        reason: "industry_already_established",
      });
    }
    const cost =
      ctx.state.ruleConfig !== null ? ctx.state.ruleConfig.industryEstablishMoneyCost : 50;
    if (!ctx.state.player.canAfford(cost)) {
      return ValidationResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: cost,
        available: ctx.state.player.money(),
      });
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const cost =
      ctx.state.ruleConfig !== null ? ctx.state.ruleConfig.industryEstablishMoneyCost : 50;
    const paid = ctx.state.player.spendMoney(cost, "industry_establish");
    if (!paid.ok) {
      return CommandResult.failure(paid.code, paid.details);
    }
    ctx.state.industry.establish(this.factionId, this.industryId);
    ctx.state.advanceRevision();
    const details: Record<string, unknown> = {
      faction_id: this.factionId,
      industry_id: this.industryId,
      money_spent: cost,
      industry: ctx.state.industry.industry(this.factionId),
    };
    ctx.state.recordEvent("industry_established", deepClone(details));
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = details;
    return result;
  }
}
