// Source: Myriad_Ruin/src/cards/view/exposure_view.gd

import { deepClone } from "../gdcompat";

export interface ExposureViewDictionary {
  total: number;
  month_delta: number;
  multiplier: number;
  next_threshold: number;
  entries: Record<string, unknown>[];
  crossed_thresholds: number[];
}

export class ExposureView {
  total = 0;
  monthDelta = 0;
  multiplier = 1.0;
  nextThreshold = 0;
  entries: Record<string, unknown>[] = [];
  crossedThresholds: number[] = [];

  copyView(): ExposureView {
    const copy = new ExposureView();
    copy.total = this.total;
    copy.monthDelta = this.monthDelta;
    copy.multiplier = this.multiplier;
    copy.nextThreshold = this.nextThreshold;
    copy.entries = deepClone(this.entries);
    copy.crossedThresholds = [...this.crossedThresholds];
    return copy;
  }

  toDictionary(): ExposureViewDictionary {
    return {
      total: this.total,
      month_delta: this.monthDelta,
      multiplier: this.multiplier,
      next_threshold: this.nextThreshold,
      entries: deepClone(this.entries),
      crossed_thresholds: [...this.crossedThresholds],
    };
  }
}
