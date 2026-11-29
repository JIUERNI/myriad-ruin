// Source: Myriad_Ruin/src/cards/runtime/state_result.gd

import { deepClone } from "../gdcompat";

export interface StateEventRecord {
  kind: string;
  payload: Record<string, unknown>;
}

export class StateResult {
  ok = false;
  code = "";
  details: Record<string, unknown> = {};
  events: StateEventRecord[] = [];
  resolution: Record<string, unknown> = {};

  static success(
    details: Record<string, unknown> = {},
    events: StateEventRecord[] = [],
  ): StateResult {
    const result = new StateResult();
    result.ok = true;
    result.details = deepClone(details);
    result.events = deepClone(events);
    return result;
  }

  static failure(code: string, details: Record<string, unknown> = {}): StateResult {
    const result = new StateResult();
    result.ok = false;
    result.code = code;
    result.details = deepClone(details);
    return result;
  }

  withEvent(kind: string, payload: Record<string, unknown> = {}): StateResult {
    this.events.push({ kind, payload: deepClone(payload) });
    return this;
  }

  firstEventOf(kind: string): StateEventRecord | Record<string, never> {
    for (const event of this.events) {
      if (String(event.kind ?? "") === kind) {
        return event;
      }
    }
    return {};
  }
}
