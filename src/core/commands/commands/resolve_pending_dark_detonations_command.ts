// Source: Myriad_Ruin/src/core/command/commands/resolve_pending_dark_detonations_command.gd

import { asArray, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class ResolvePendingDarkDetonationsCommand extends GameCommand {
  constructor() {
    super(CommandIds.RESOLVE_PENDING_DARK_DETONATIONS);
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady()) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.dark === null || ctx.state === null) {
      const code =
        ctx.content === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return CommandResult.failure(code, {});
    }
    const resolution = ctx.dark.resolvePendingDetonations();
    const events: Record<string, unknown>[] = [];
    for (const ev of asArray(resolution.events)) {
      if (isPlainObject(ev)) {
        events.push(deepClone(ev));
      }
    }
    if (!resolution.ok) {
      const blocked = CommandResult.failure(
        String(resolution.code ?? "DARK_DETONATION_BLOCKED"),
        {
          processed: toInt(resolution.processed, 0),
          blocked: Boolean(resolution.blocked),
        },
      );
      blocked.events = events;
      blocked.revision = toInt(resolution.revision, ctx.state.revision);
      return blocked;
    }
    const result = CommandResult.success(
      toInt(resolution.revision, ctx.state.revision),
      events,
    );
    result.details = { processed: toInt(resolution.processed, 0) };
    return result;
  }
}
