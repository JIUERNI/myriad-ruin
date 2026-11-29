// Source: Myriad_Ruin/src/cards/rules/exposure_service.gd

import { RuleConfig } from "../content/rule_config";
import { toInt } from "../gdcompat";
import type { ExposureLedger } from "../state/exposure_ledger";
import type { RunState } from "../state/run_state";
import { ExposureView } from "../view/exposure_view";

export class ExposureService {
  static readonly REPUTATION_MULTIPLIER_BASE = 1.0;
  static readonly REPUTATION_MULTIPLIER_RENOWNED = 1.5;
  static readonly REPUTATION_MULTIPLIER_FAMED = 2.0;

  private _runState: RunState | null;
  private _ruleConfig: RuleConfig | null;

  constructor(runState: RunState | null, ruleConfig: RuleConfig | null = null) {
    this._runState = runState;
    this._ruleConfig = ruleConfig;
  }

  apply(
    amount: number,
    sourceKind: string,
    sourceId: string,
    timing: string,
    category: string,
  ): ExposureView {
    return this._applyInternal(amount, sourceKind, sourceId, timing, category, true);
  }

  applyFlat(
    amount: number,
    sourceKind: string,
    sourceId: string,
    timing: string,
    category: string,
  ): ExposureView {
    return this._applyInternal(amount, sourceKind, sourceId, timing, category, false);
  }

  private _applyInternal(
    amount: number,
    sourceKind: string,
    sourceId: string,
    timing: string,
    category: string,
    useMultiplier: boolean,
  ): ExposureView {
    if (this._runState === null || !this._runState.exposure) {
      return new ExposureView();
    }
    const crossed = this._checkThresholds();
    this._runState.exposure.setMultiplier(this._multiplierForReputation());
    this._runState.exposure.applyEntry(
      amount,
      sourceKind,
      sourceId,
      timing,
      category,
      this._runState.month,
      useMultiplier,
    );
    const extraCrossed = this._checkThresholds();
    for (const threshold of extraCrossed) {
      if (!crossed.includes(threshold)) crossed.push(threshold);
    }
    const view = this.buildView();
    view.crossedThresholds = crossed;
    return view;
  }

  private _multiplierForReputation(): number {
    const reputation = toInt(this._runState!.attributes.reputation, 0);
    if (reputation >= 6) return ExposureService.REPUTATION_MULTIPLIER_FAMED;
    if (reputation >= 3) return ExposureService.REPUTATION_MULTIPLIER_RENOWNED;
    return ExposureService.REPUTATION_MULTIPLIER_BASE;
  }

  buildView(): ExposureView {
    const view = new ExposureView();
    if (this._runState === null || !this._runState.exposure) {
      view.nextThreshold = this._dangerThreshold();
      return view;
    }
    const ledger = this._runState.exposure;
    view.total = ledger.total;
    view.monthDelta = ledger.monthDelta;
    view.multiplier = ledger.multiplier;
    view.entries = ledger.getEntriesForMonth(this._runState.month);
    view.nextThreshold = this._nextThreshold(ledger);
    return view;
  }

  private _dangerThreshold(): number {
    if (this._ruleConfig === null) {
      return new RuleConfig().exposureDangerThreshold;
    }
    return this._ruleConfig.exposureDangerThreshold;
  }

  private _checkThresholds(): number[] {
    const crossed: number[] = [];
    if (this._runState === null || !this._runState.exposure) return crossed;
    const threshold = this._dangerThreshold();
    if (threshold <= 0) return crossed;
    if (this._runState.exposure.total >= threshold && !this._runState.exposure.hasThreshold(threshold)) {
      this._runState.exposure.markThreshold(threshold);
      crossed.push(threshold);
      this._runState.recordEvent("exposure_threshold_reached", {
        threshold,
        total: this._runState.exposure.total,
        month: this._runState.month,
      });
    }
    return crossed;
  }

  private _nextThreshold(ledger: ExposureLedger): number {
    const threshold = this._dangerThreshold();
    if (threshold <= 0) return 0;
    if (ledger.total >= threshold || ledger.hasThreshold(threshold)) return 0;
    return threshold;
  }
}
