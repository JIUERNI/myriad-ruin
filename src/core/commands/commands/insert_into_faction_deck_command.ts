// Source: Myriad_Ruin/src/core/command/commands/insert_into_faction_deck_command.gd

import { toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class InsertIntoFactionDeckCommand extends GameCommand {
  factionId = "";
  instanceId = "";
  position = 0;

  constructor(factionId = "", instanceId = "", position = 0) {
    super(CommandIds.INSERT_INTO_FACTION_DECK);
    this.factionId = factionId;
    this.instanceId = instanceId;
    this.position = position;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    const targetId = `target.faction_deck.${this.factionId}`;
    if (ctx.placement === null) {
      const code =
        ctx.content === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {
        faction_id: this.factionId,
        instance_id: this.instanceId,
        position: this.position,
      });
    }
    const stateResult = ctx.placement.commit(this.instanceId, targetId, this.position);
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.instanceId = String(command.card_instance_id ?? command.instance_id ?? "");
    this.position = toInt(command.position, 0);
  }
}
