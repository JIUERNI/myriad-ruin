// Source: Myriad_Ruin/src/core/command/commands/respond_month_event_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class RespondMonthEventCommand extends GameCommand {
  responseId = "";
  cardInstanceId = "";

  constructor(responseId = "") {
    super(CommandIds.RESPOND_MONTH_EVENT);
    this.responseId = responseId;
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.monthFlow === null || ctx.assembler === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    return ValidationResult.success();
  }

  override execute(ctx: GameContext): CommandResult {
    if (ctx.state === null || ctx.monthFlow === null || ctx.assembler === null) {
      return CommandResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const eventStart = ctx.state.eventLog.size();
    const resultData = ctx.monthFlow.respondMonthEvent(
      this.responseId,
      this.cardInstanceId,
    );
    return ctx.assembler.assemble(resultData, CommandIds.RESPOND_MONTH_EVENT, eventStart);
  }

  override configure(command: Record<string, unknown>): void {
    this.responseId = String(command.response_id ?? command.response ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }
}
