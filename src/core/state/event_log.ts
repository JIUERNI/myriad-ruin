// Source: Myriad_Ruin/src/cards/runtime/event_log.gd

import { clampi, deepClone, isPlainObject, maxi, toInt } from "../gdcompat";

export class EventLog {
  private _events: Record<string, unknown>[] = [];
  private _nextSeq = 1;

  append(kind: string, payload: Record<string, unknown> = {}): Record<string, unknown> {
    const event: Record<string, unknown> = {
      seq: this._nextSeq,
      kind,
    };
    for (const [key, value] of Object.entries(payload)) {
      if (key === "seq" || key === "kind") continue;
      event[key] = deepClone(value);
    }
    this._nextSeq += 1;
    this._events.push(event);
    return deepClone(event);
  }

  size(): number {
    return this._events.length;
  }

  getEventsFrom(startIndex: number): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    const first = maxi(startIndex, 0);
    for (let index = first; index < this._events.length; index++) {
      const event = this._events[index];
      if (event) {
        result.push(deepClone(event));
      }
    }
    return result;
  }

  getEvents(): Record<string, unknown>[] {
    return this.getEventsFrom(0);
  }

  truncateTo(targetSize: number): void {
    const target = clampi(targetSize, 0, this._events.length);
    this._events.length = target;
    let maxSeq = 0;
    for (const event of this._events) {
      maxSeq = maxi(maxSeq, toInt(event.seq, 0));
    }
    this._nextSeq = maxi(maxSeq + 1, target + 1);
  }

  static fromDictionary(data: Record<string, unknown>): EventLog {
    const restored = new EventLog();
    const rawEvents = Array.isArray(data.events) ? data.events : [];
    for (const rawEvent of rawEvents) {
      if (isPlainObject(rawEvent)) {
        restored._events.push(deepClone(rawEvent));
      }
    }
    let maxSeq = 0;
    for (const event of restored._events) {
      maxSeq = maxi(maxSeq, toInt(event.seq, 0));
    }
    restored._nextSeq = maxi(toInt(data.next_seq, 0), maxSeq + 1);
    return restored;
  }

  toDictionary(): Record<string, unknown> {
    return {
      events: this.getEvents(),
      next_seq: this._nextSeq,
    };
  }
}
