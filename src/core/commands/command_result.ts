// Source: Myriad_Ruin/src/core/command/command_result.gd

import { deepClone, isPlainObject } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import { RunState } from "../state/run_state";
import { StateResult } from "../state/state_result";
import { CardSnapshot } from "../view/card_snapshot";

export class CommandResult {
  ok = false;
  code = "";
  revision = 0;
  events: Record<string, unknown>[] = [];
  snapshot: CardSnapshot | null = null;
  details: Record<string, unknown> = {};
  resolution: Record<string, unknown> = {};

  static success(revision: number, events: readonly unknown[] = []): CommandResult {
    const result = new CommandResult();
    result.ok = true;
    result.revision = revision;
    for (const event of events) {
      if (isPlainObject(event)) {
        result.events.push(deepClone(event));
      }
    }
    return result;
  }

  static failure(code: string, details: Record<string, unknown> = {}): CommandResult {
    const result = new CommandResult();
    result.ok = false;
    result.code = code;
    result.details = deepClone(details);
    return result;
  }

  static fromStateResult(
    stateResult: StateResult | null,
    runState: RunState | null,
  ): CommandResult {
    if (stateResult === null) {
      return CommandResult.failure(CardErrorCodes.UNKNOWN_COMMAND, {});
    }
    let result: CommandResult;
    if (stateResult.ok) {
      result = CommandResult.success(
        runState !== null ? runState.revision : 0,
        stateResult.events as unknown as Record<string, unknown>[],
      );
    } else {
      result = CommandResult.failure(stateResult.code, stateResult.details);
      result.events = deepClone(stateResult.events as unknown as Record<string, unknown>[]);
    }
    if (Object.keys(stateResult.details).length > 0) {
      result.details = deepClone(stateResult.details);
    }
    result.resolution = deepClone(stateResult.resolution);
    return result;
  }

  toDictionary(): Record<string, unknown> {
    return {
      ok: this.ok,
      code: this.code,
      revision: this.revision,
      events: deepClone(this.events),
      snapshot: this.snapshot !== null ? this.snapshot.toDictionary() : {},
      details: deepClone(this.details),
      resolution: deepClone(this.resolution),
    };
  }
}
