// Source: Myriad_Ruin/src/cards/runtime/attribute_set.gd

import { clampi, deepClone, maxi, mini, toInt } from "../gdcompat";
import { StateResult } from "./state_result";

export const ATTRIBUTE_NAMES = [
  "physique",
  "intelligence",
  "immortal_art",
  "reputation",
] as const;

export type AttributeName = (typeof ATTRIBUTE_NAMES)[number];

export class AttributeSet {
  static readonly ATTRIBUTES: readonly AttributeName[] = ATTRIBUTE_NAMES;

  static readonly DEFAULT_VALUES: Record<AttributeName, number> = {
    physique: 5,
    intelligence: 3,
    immortal_art: 0,
    reputation: 0,
  };

  private _maxValue = 10;
  private _values: Record<string, number> = {};

  constructor(initialValues: Record<string, unknown> = {}, maxValue = 10) {
    this._maxValue = maxi(1, maxValue);
    this._values = {};
    for (const key of AttributeSet.ATTRIBUTES) {
      const defVal = AttributeSet.DEFAULT_VALUES[key];
      this._values[key] = clampi(toInt(initialValues[key], defVal), 0, this._maxValue);
    }
  }

  getValue(attribute: string): number {
    return toInt(this._values[attribute], 0);
  }

  maxValue(): number {
    return this._maxValue;
  }

  has(attribute: string): boolean {
    return (AttributeSet.ATTRIBUTES as readonly string[]).includes(attribute);
  }

  values(): Record<string, number> {
    return deepClone(this._values);
  }

  refValues(): Record<string, number> {
    return this._values;
  }

  setValues(newValues: Record<string, unknown>): void {
    for (const key of AttributeSet.ATTRIBUTES) {
      const current = this._values[key] ?? 0;
      this._values[key] = clampi(toInt(newValues[key], current), 0, this._maxValue);
    }
  }

  applyDelta(attribute: string, delta: number, softCap = -1): StateResult {
    if (!this.has(attribute)) {
      return StateResult.failure("UNSUPPORTED_ATTRIBUTE", { attribute });
    }
    const before = this.getValue(attribute);
    let after: number;
    let capped = false;
    if (delta > 0 && softCap > 0) {
      if (before >= softCap) {
        after = before;
      } else {
        after = clampi(before + delta, 0, mini(this._maxValue, softCap));
      }
      capped = after < before + delta;
    } else {
      after = clampi(before + delta, 0, this._maxValue);
    }
    this._values[attribute] = after;
    return StateResult.success({
      attribute,
      before,
      after,
      delta: after - before,
      capped_by_soft_cap: capped,
    });
  }

  forceValue(attribute: string, value: number): void {
    if (this.has(attribute)) {
      this._values[attribute] = clampi(value, 0, this._maxValue);
    }
  }

  toDictionary(): Record<string, number> {
    return deepClone(this._values);
  }
}
