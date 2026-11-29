// Source: Myriad_Ruin/src/domain/publish_policy.gd

import type { CommandResult } from "../commands/command_result";
import { asDict, deepClone } from "../gdcompat";
import { RunState } from "../state/run_state";
import { VisibilityPolicy } from "../view/visibility_policy";

export interface PublishedGameEvent {
  name: string;
  payload: Record<string, unknown>;
}

export interface PublishActions {
  game_events: PublishedGameEvent[];
  run_ended: Record<string, unknown>;
  phase_name: string;
}

export class PublishPolicy {
  static collect(
    result: CommandResult | null,
    previousPhase: string,
    state: RunState | null,
    currentPhase: string,
  ): PublishActions {
    const gameEvents: PublishedGameEvent[] = [];
    const actions: PublishActions = {
      game_events: gameEvents,
      run_ended: {},
      phase_name: "",
    };
    if (result === null) {
      return actions;
    }
    const responseGateOpen =
      result.snapshot !== null &&
      result.snapshot.phase === RunState.PHASE_MONTH_EVENT_RESPONSE &&
      Boolean(result.details.event_pending);
    if (!responseGateOpen) {
      for (const event of result.events) {
        if (String(event.kind ?? "") === "month_ended") {
          continue;
        }
        const projected = VisibilityPolicy.publishable(event, state);
        if (Object.keys(projected).length === 0) {
          continue;
        }
        const kind = String(event.kind ?? "");
        if (kind === "run_ended") {
          actions.run_ended = {
            outcome_name: String(projected.outcome_name ?? ""),
            summary: deepClone(asDict(projected.summary)),
          };
          continue;
        }
        delete projected.kind;
        delete projected.seq;
        gameEvents.push({ name: kind, payload: projected });
      }
    }
    const nextPhase = result.snapshot !== null ? result.snapshot.phase : currentPhase;
    if (previousPhase.length > 0 && nextPhase.length > 0 && previousPhase !== nextPhase) {
      actions.phase_name = nextPhase;
    }
    return actions;
  }
}
