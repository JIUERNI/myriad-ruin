// Source: Myriad_Ruin/src/core/command/commands/commit_faction_intel_command.gd

import { CardType } from "../../content/card_context_enum";
import { CardErrorCodes } from "../../rules/error_codes";
import { RunState } from "../../state/run_state";
import { ValidationResult } from "../../state/validation_result";
import { CommandIds } from "../command_ids";
import { CommandResult } from "../command_result";
import { GameCommand } from "../game_command";
import type { GameContext } from "../game_context";

export class CommitFactionIntelCommand extends GameCommand {
  factionId = "";
  cardInstanceId = "";

  constructor() {
    super(CommandIds.COMMIT_FACTION_INTEL);
  }

  override configure(command: Record<string, unknown>): void {
    this.factionId = String(command.faction_id ?? "");
    this.cardInstanceId = String(command.card_instance_id ?? "");
  }

  override guard(ctx: GameContext): ValidationResult {
    if (!ctx.isReady() || ctx.state === null || ctx.placement === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (ctx.state.phase !== RunState.PHASE_PLACEMENT) {
      return ValidationResult.failure(CardErrorCodes.WRONG_PHASE);
    }
    if (this.factionId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        faction_id: this.factionId,
      });
    }
    const actionId = this._findAction(ctx);
    if (actionId.length === 0) {
      return ValidationResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        required: 1,
        available: 0,
      });
    }
    return ctx.placement.validate(actionId, this._targetId(), 0);
  }

  override execute(ctx: GameContext): CommandResult {
    const actionId = this._findAction(ctx);
    if (actionId.length === 0) {
      return CommandResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND);
    }
    const stateResult = ctx.placement!.commit(actionId, this._targetId(), 0, {
      faction_id: this.factionId,
    });
    return CommandResult.fromStateResult(stateResult, ctx.state);
  }

  private _findAction(ctx: GameContext): string {
    const state = ctx.state!;
    const content = ctx.content;
    if (this.cardInstanceId.length > 0 && state.isInHand(this.cardInstanceId)) {
      const instance = state.getInstance(this.cardInstanceId);
      const definition =
        instance !== null && content !== null ? content.getCard(instance.definitionId) : null;
      if (definition !== null && definition.type === CardType.ACTION) {
        return this.cardInstanceId;
      }
    }
    for (const instanceId of state.hand) {
      const instance = state.getInstance(instanceId);
      if (instance === null || content === null) {
        continue;
      }
      const definition = content.getCard(instance.definitionId);
      if (definition !== null && definition.type === CardType.ACTION) {
        return instanceId;
      }
    }
    return "";
  }

  private _targetId(): string {
    return `target.faction_intel.${this.factionId}`;
  }
}
