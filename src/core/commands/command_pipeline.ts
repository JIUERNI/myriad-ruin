// Source: Myriad_Ruin/src/core/command/command_pipeline.gd

import { CardErrorCodes } from "../rules/error_codes";
import { FlowState } from "../state/flow_state";
import { ValidationResult } from "../state/validation_result";
import { CommandFinalizer } from "./command_finalizer";
import { CommandResult } from "./command_result";
import { CommandTransaction } from "./command_transaction";
import type { GameCommand } from "./game_command";
import type { GameContext } from "./game_context";

export class CommandPipeline {
  static run(cmd: GameCommand, ctx: GameContext): CommandResult {
    const gate = CommandPipeline._runEndedGate(cmd, ctx);
    if (!gate.ok) {
      const blocked = CommandResult.failure(gate.code, gate.details);
      return CommandFinalizer.finalize(blocked, ctx.state, ctx.currentSnapshot());
    }

    const verdict = cmd.guard(ctx);
    if (!verdict.ok) {
      const rejection = CommandResult.failure(verdict.code, verdict.details);
      return CommandFinalizer.finalize(rejection, ctx.state, ctx.currentSnapshot());
    }

    let transaction: CommandTransaction | null = null;
    if (cmd.requiresTransaction() && ctx.state !== null) {
      transaction = new CommandTransaction();
      transaction.begin(ctx.state);
    }
    const result = cmd.execute(ctx);

    if (transaction !== null) {
      if (result.ok) {
        transaction.commit();
      } else {
        transaction.rollback(ctx.state);
        result.events = [];
      }
    }

    return CommandFinalizer.finalize(result, ctx.state, ctx.currentSnapshot());
  }

  private static _runEndedGate(cmd: GameCommand, ctx: GameContext): ValidationResult {
    if (ctx.state === null || cmd.allowsRunEnded()) {
      return ValidationResult.success();
    }
    if (ctx.state.getFlag(FlowState.KEY_RUN_ENDED, false)) {
      return ValidationResult.failure(CardErrorCodes.RUN_ENDED, { command: cmd.id });
    }
    return ValidationResult.success();
  }
}
