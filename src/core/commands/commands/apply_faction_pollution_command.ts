// Source: Myriad_Ruin/src/core/command/commands/apply_faction_pollution_command.gd

import { asArray, asDict, deepClone, toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class ApplyFactionPollutionCommand extends GameCommand {
  factionId = "";
  amount = 0;

  constructor(factionId = "", amount = 0) {
    super(CommandIds.APPLY_FACTION_POLLUTION);
    this.factionId = factionId;
    this.amount = amount;
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.amount = toInt(command.amount, 0);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.factionDeck === null || ctx.state === null) {
      const code = ctx.content === null
        ? CardErrorCodes.CONTENT_NOT_LOADED
        : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        faction_id: this.factionId,
        amount: this.amount,
      });
    }
    const eventStart = ctx.state.eventLog.size();
    const mutation = ctx.factionDeck.applyPollution(this.factionId, this.amount);
    if (mutation.ok !== true) {
      return CommandResult.failure(
        String(mutation.code ?? CardErrorCodes.FACTION_POLLUTION_INVALID),
        {
          faction_id: this.factionId,
          amount: this.amount,
          context: deepClone(asDict(mutation.details)),
        },
      );
    }
    if (mutation.changed === true) {
      ctx.state.advanceRevision();
    }
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      pollution: toInt(mutation.pollution, 0),
      upgrade_level: toInt(mutation.upgrade_level, 0),
      collapsed: mutation.collapsed === true,
      newly_unlocked: [...asArray(mutation.newly_unlocked)],
    };
    return result;
  }
}
