// Source: Myriad_Ruin/src/cards/runtime/exposure_ledger.gd

import { asDict, deepClone, floori, isPlainObject, maxi, toFloat, toInt } from "../gdcompat";

export class ExposureLedger {
  private _entries: Record<string, unknown>[] = [];
  private _total = 0;
  private _monthDelta = 0;
  private _multiplier = 1.0;
  private _thresholdFlags: Record<string, boolean> = {};
  private _currentMonth = 1;
  private _meditatedThisMonth = false;
  private _whitewashedThisMonth = false;

  constructor(multiplier = 1.0) {
    this._multiplier = multiplier;
  }

  get entries(): Record<string, unknown>[] {
    return deepClone(this._entries);
  }

  get total(): number {
    return this._total;
  }

  get monthDelta(): number {
    return this._monthDelta;
  }

  get multiplier(): number {
    return this._multiplier;
  }

  get thresholdFlags(): Record<string, boolean> {
    return { ...this._thresholdFlags };
  }

  get currentMonth(): number {
    return this._currentMonth;
  }

  get meditatedThisMonth(): boolean {
    return this._meditatedThisMonth;
  }

  get whitewashedThisMonth(): boolean {
    return this._whitewashedThisMonth;
  }

  setMultiplier(value: number): void {
    this._multiplier = value;
  }

  applyEntry(
    amount: number,
    sourceKind: string,
    sourceId: string,
    timing: string,
    category: string,
    month: number,
    useMultiplier = true,
  ): Record<string, unknown> {
    const effectiveAmount =
      amount < 0 || !useMultiplier ? amount : floori(amount * this._multiplier);
    const beforeTotal = this._total;
    this._total = maxi(0, this._total + effectiveAmount);
    const actualDelta = this._total - beforeTotal;
    this._monthDelta += actualDelta;
    this._currentMonth = month;
    const entry: Record<string, unknown> = {
      seq: this._entries.length + 1,
      base_amount: amount,
      amount: effectiveAmount,
      multiplier: this._multiplier,
      source_kind: sourceKind,
      source_id: sourceId,
      timing,
      category,
      applied_at_month: month,
      total_after: this._total,
    };
    this._entries.push(entry);
    return deepClone(entry);
  }

  beginMonth(month: number): void {
    this._monthDelta = 0;
    this._currentMonth = month;
    this._meditatedThisMonth = false;
    this._whitewashedThisMonth = false;
  }

  syncMonth(month: number): void {
    this._currentMonth = month;
  }

  markMeditated(): void {
    this._meditatedThisMonth = true;
  }

  markWhitewashed(): void {
    this._whitewashedThisMonth = true;
  }

  getEntriesForMonth(month: number): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    for (const entry of this._entries) {
      if (toInt(entry.applied_at_month, 0) === month) {
        result.push(deepClone(entry));
      }
    }
    return result;
  }

  getEntries(): Record<string, unknown>[] {
    return deepClone(this._entries);
  }

  markThreshold(threshold: number): void {
    this._thresholdFlags[String(threshold)] = true;
  }

  hasThreshold(threshold: number): boolean {
    return Boolean(this._thresholdFlags[String(threshold)]);
  }

  getThresholdFlags(): Record<string, boolean> {
    return { ...this._thresholdFlags };
  }

  toDictionary(): Record<string, unknown> {
    return {
      total: this._total,
      month_delta: this._monthDelta,
      multiplier: this._multiplier,
      threshold_flags: { ...this._thresholdFlags },
      entries: deepClone(this._entries),
      current_month: this._currentMonth,
      meditated_this_month: this._meditatedThisMonth,
      whitewashed_this_month: this._whitewashedThisMonth,
    };
  }

  static fromDictionary(data: Record<string, unknown>): ExposureLedger {
    const ledger = new ExposureLedger(toFloat(data.multiplier, 1.0));
    ledger._total = toInt(data.total, 0);
    ledger._monthDelta = toInt(data.month_delta, 0);
    ledger._currentMonth = toInt(data.current_month, 1);
    ledger._meditatedThisMonth = Boolean(data.meditated_this_month ?? false);
    ledger._whitewashedThisMonth = Boolean(data.whitewashed_this_month ?? false);
    const rawThresholds = asDict(data.threshold_flags);
    for (const [key, val] of Object.entries(rawThresholds)) {
      if (val) {
        ledger._thresholdFlags[String(key)] = true;
      }
    }
    const rawEntries = Array.isArray(data.entries) ? data.entries : [];
    for (const rawEntry of rawEntries) {
      if (isPlainObject(rawEntry)) {
        ledger._entries.push(deepClone(rawEntry));
      }
    }
    return ledger;
  }

  copyForPreflight(): ExposureLedger {
    const copy = new ExposureLedger(this._multiplier);
    copy._entries = deepClone(this._entries);
    copy._total = this._total;
    copy._monthDelta = this._monthDelta;
    copy._thresholdFlags = { ...this._thresholdFlags };
    copy._currentMonth = this._currentMonth;
    copy._meditatedThisMonth = this._meditatedThisMonth;
    copy._whitewashedThisMonth = this._whitewashedThisMonth;
    return copy;
  }
}
