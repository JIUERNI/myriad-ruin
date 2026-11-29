// Source: Myriad_Ruin/src/core/command/commands/lock_face_up_intervention_command.gd

import { CardErrorCodes } from "../../rules/error_codes";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class LockFaceUpInterventionCommand extends GameCommand {
  factionId = "";
  interventionId = "";
  cardInstanceId = "";

  constructor(factionId = "", interventionId = "", cardInstanceId = "") {
    super(CommandIds.LOCK_FACE_UP_INTERVENTION);
    this.factionId = factionId;
    this.interventionId = interventionId;
    this.cardInstanceId = cardInstanceId;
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
    const resultData = ctx.monthFlow.lockFaceUpIntervention(
      this.factionId,
      this.interventionId,
      this.cardInstanceId,
    );
    return ctx.assembler.assemble(
      resultData,
      CommandIds.LOCK_FACE_UP_INTERVENTION,
      eventStart,
    );
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.interventionId = String(command.intervention_id ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }
}
