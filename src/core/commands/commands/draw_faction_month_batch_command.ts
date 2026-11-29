// Source: Myriad_Ruin/src/core/command/commands/draw_faction_month_batch_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import type { FactionDeckEntry } from "../../state/faction_deck_entry";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 执行一个势力当月的原子双抽；revision 递增点随本命令一起从门面迁来。 */
export class DrawFactionMonthBatchCommand extends GameCommand {
  factionId: string;

  constructor(factionId = "") {
    super(CommandIds.DRAW_FACTION_MONTH_BATCH);
    this.factionId = factionId;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.factionDeck === null || ctx.state === null) {
      const unavailableCode =
        ctx.content === null
          ? CardErrorCodes.CONTENT_NOT_LOADED
          : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(unavailableCode, {
        faction_id: this.factionId,
      });
    }
    const eventStart = ctx.state.eventLog.size();
    const batch = ctx.factionDeck.drawMonthBatch(this.factionId);
    if (batch.ok !== true) {
      return CommandResult.failure(
        String(batch.code ?? CardErrorCodes.FACTION_DECK_EMPTY),
        {
          faction_id: this.factionId,
          no_op: batch.no_op === true,
        },
      );
    }
    const publicEntry =
      (batch.public_entry as FactionDeckEntry | null | undefined) ?? null;
    ctx.state.advanceRevision();
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      public_card_available: publicEntry !== null,
      revision: ctx.state.revision,
    };
    if (publicEntry !== null) {
      result.details.entry_id = publicEntry.entryId;
      result.details.card_id = publicEntry.cardId;
    }
    return result;
  }

  /** 字典命令入口：参数解析归本命令。 */
  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
  }
}
