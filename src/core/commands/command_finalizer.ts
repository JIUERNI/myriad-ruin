// Source: Myriad_Ruin/src/core/command/command_finalizer.gd

import type { RunState } from "../state/run_state";
import type { CardSnapshot } from "../view/card_snapshot";
import type { CommandResult } from "./command_result";

export class CommandFinalizer {
  static finalize(
    result: CommandResult,
    runState: RunState | null,
    snapshot: CardSnapshot | null,
  ): CommandResult {
    result.revision = runState !== null ? runState.revision : 0;
    result.snapshot = snapshot;
    return result;
  }

  static hasExposureEvent(events: Record<string, unknown>[]): boolean {
    for (const event of events) {
      const kind = String(event.kind ?? "");
      if (kind === "exposure_applied" || kind === "exposure_threshold_reached") {
        return true;
      }
    }
    return false;
  }
}
