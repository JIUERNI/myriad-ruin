// Source: Myriad_Ruin/src/core/command/commands/draw_faction_card_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

/** 从势力牌堆抽一张牌。revision 递增点随本命令一起从门面迁来，保持「只在确实抽出牌时 +1」的可重放语义。 */
export class DrawFactionCardCommand extends GameCommand {
  factionId: string;

  constructor(factionId = "") {
    super(CommandIds.DRAW_FACTION_CARD);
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
      const code =
        ctx.content === null
          ? CardErrorCodes.CONTENT_NOT_LOADED
          : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, { faction_id: this.factionId });
    }
    if (ctx.factionDeck.isCollapsed(this.factionId)) {
      return CommandResult.failure(CardErrorCodes.FACTION_DECK_COLLAPSED, {
        faction_id: this.factionId,
      });
    }
    const eventStart = ctx.state.eventLog.size();
    const entry = ctx.factionDeck.drawNext(this.factionId);
    if (entry === null) {
      return CommandResult.failure(CardErrorCodes.FACTION_DECK_EMPTY, {
        faction_id: this.factionId,
      });
    }
    ctx.state.advanceRevision();
    const result = CommandResult.success(
      ctx.state.revision,
      ctx.state.eventLog.getEventsFrom(eventStart),
    );
    result.details = {
      faction_id: this.factionId,
      entry_id: entry.entryId,
      card_id: entry.cardId,
      revision: ctx.state.revision,
    };
    return result;
  }

  /** 字典命令入口：参数解析归本命令。 */
  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
  }
}
