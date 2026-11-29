// Source: Myriad_Ruin/src/core/command/commands/insert_dark_command.gd

import { RuleConfig } from "../../content/rule_config";
import { floori } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class InsertDarkCommand extends GameCommand {
  factionId = "";
  cardInstanceId = "";
  band = "";

  constructor(factionId = "", cardInstanceId = "", band = "") {
    super(CommandIds.INSERT_DARK);
    this.factionId = factionId;
    this.cardInstanceId = cardInstanceId;
    this.band = band;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.dark === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.dark === null || ctx.insertPositions === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    let minMonth = RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH;
    if (ctx.state.ruleConfig !== null) {
      minMonth = ctx.state.ruleConfig.darkCardMinMonth;
    }
    if (ctx.state.month < minMonth) {
      return CommandResult.failure(CardErrorCodes.DARK_INSERT_TOO_EARLY, {
        required_month: minMonth,
        month: ctx.state.month,
        faction_id: this.factionId,
        band: this.band,
      });
    }
    let insertLimit = RuleConfig.DEFAULT_DARK_CARD_INSERTS_PER_MONTH;
    if (ctx.state.ruleConfig !== null) {
      insertLimit = ctx.state.ruleConfig.darkCardInsertsPerMonth;
    }
    if (ctx.state.darkInsertsThisMonth >= insertLimit) {
      return CommandResult.failure(CardErrorCodes.DARK_LIMIT_REACHED, {
        limit: insertLimit,
        used: ctx.state.darkInsertsThisMonth,
        faction_id: this.factionId,
        band: this.band,
      });
    }
    const positions = ctx.insertPositions.positions(this.factionId, this.cardInstanceId);
    const matchingPositions: number[] = [];
    for (const positionView of positions) {
      const expectedBand = positionView.band === "mid" ? "middle" : positionView.band;
      if (expectedBand === this.band && positionView.allowed) {
        matchingPositions.push(positionView.position);
      }
    }
    if (matchingPositions.length > 0) {
      let selectedIndex = 0;
      if (this.band === "middle") {
        selectedIndex = floori((matchingPositions.length - 1) / 2.0);
      }
      const stateResult = ctx.dark.insertDark(
        this.factionId,
        this.cardInstanceId,
        matchingPositions[selectedIndex]!,
      );
      return CommandResult.fromStateResult(stateResult, ctx.state);
    }
    let lockReason = "";
    for (const positionView of positions) {
      const expectedBand = positionView.band === "mid" ? "middle" : positionView.band;
      if (expectedBand === this.band && positionView.lockReason.length > 0) {
        lockReason = positionView.lockReason;
        break;
      }
    }
    if (lockReason.length > 0) {
      return CommandResult.failure(lockReason, {
        faction_id: this.factionId,
        band: this.band,
        card_instance_id: this.cardInstanceId,
      });
    }
    return CommandResult.failure(CardErrorCodes.INVALID_POSITION, {
      faction_id: this.factionId,
      band: this.band,
      card_instance_id: this.cardInstanceId,
    });
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
    this.band = String(command.band ?? "");
  }
}
