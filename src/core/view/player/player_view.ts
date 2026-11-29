// Source: Myriad_Ruin/src/cards/view/player/player_view.gd

import { deepClone } from "../../gdcompat";

export class PlayerView {
  kind: string;

  constructor(kind = "") {
    this.kind = kind;
  }

  toViewData(): unknown {
    return {};
  }

  toDictionary(): Record<string, unknown> {
    return {};
  }

  static untyped(source: readonly unknown[]): unknown[] {
    const result: unknown[] = [];
    for (const item of source) {
      result.push(deepClone(item));
    }
    return result;
  }
}
