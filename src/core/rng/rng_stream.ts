// Source: Myriad_Ruin/src/cards/runtime/rng_stream.gd

import { asDict, toInt } from "../gdcompat";
import { deriveSeed } from "./fnv1a";
import { GodotPcg32 } from "./pcg32";

export interface RngStreamSnapshot {
  name: string;
  seed: number;
  state: string;
  draw_count: number;
}

export class RngStream {
  rootSeed: number;
  streamName: string;
  seedValue: number;
  stateValue: string;
  drawCount = 0;
  private _rng: GodotPcg32;

  constructor(
    rootSeed = 1,
    streamName = "",
    stateData: Partial<RngStreamSnapshot> | Record<string, unknown> = {},
  ) {
    this.rootSeed = Math.trunc(rootSeed);
    this.streamName = streamName;
    this.seedValue = streamName === "action_deck" ? this.rootSeed : deriveSeed(this.rootSeed, streamName);
    this._rng = new GodotPcg32(this.seedValue);

    const dict = asDict(stateData);
    if (Object.keys(dict).length > 0) {
      this.seedValue = toInt(dict.seed, this.seedValue);
      this._rng.setSeed(this.seedValue);
      if (dict.state !== undefined && dict.state !== null) {
        const rawState = dict.state;
        if (typeof rawState === "string" || typeof rawState === "number" || typeof rawState === "bigint") {
          this._rng.setState(rawState);
        }
      }
      this.drawCount = toInt(dict.draw_count, 0);
    }
    this.stateValue = this._rng.getStateString();
  }

  randf(): number {
    const value = this._rng.randf();
    this.drawCount += 1;
    this.stateValue = this._rng.getStateString();
    return value;
  }

  randiRange(from: number, to: number): number {
    const value = this._rng.randiRange(from, to);
    this.drawCount += 1;
    this.stateValue = this._rng.getStateString();
    return value;
  }

  toDictionary(): RngStreamSnapshot {
    this.stateValue = this._rng.getStateString();
    return {
      name: this.streamName,
      seed: this.seedValue,
      state: this.stateValue,
      draw_count: this.drawCount,
    };
  }
}
