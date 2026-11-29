// Source: Myriad_Ruin/src/cards/runtime/player_state.gd

import { asDict, clampi, isPlainObject, maxi, toInt } from "../gdcompat";
import { AttributeSet } from "./attribute_set";
import { StateResult } from "./state_result";

export class PlayerState {
  static readonly DEFAULT_SANITY_MAX = 10;
  static readonly DEFAULT_SANITY_START = 10;
  static readonly DEFAULT_SANITY_CRISIS_THRESHOLD = 5;
  static readonly DEFAULT_EROSION_MAX = 5;
  static readonly DEFAULT_EROSION_CRISIS_LIMIT = 2;

  private _attributes: AttributeSet;
  private _money = 0;
  private _sanity: number = PlayerState.DEFAULT_SANITY_START;
  private _sanityMax: number = PlayerState.DEFAULT_SANITY_MAX;
  private _sanityCrisisThreshold: number = PlayerState.DEFAULT_SANITY_CRISIS_THRESHOLD;
  private _sanityCrisisStep = -1;
  private _erosion = 0;
  private _erosionMax: number = PlayerState.DEFAULT_EROSION_MAX;
  private _erosionCrisisLimit: number = PlayerState.DEFAULT_EROSION_CRISIS_LIMIT;
  private _erosionCrisisCount = 0;
  private _erosionLocked = false;

  constructor(
    attributes: Record<string, unknown> = {},
    startingMoney = 3,
    maxSanity = PlayerState.DEFAULT_SANITY_MAX,
    sanityStart = PlayerState.DEFAULT_SANITY_START,
    crisisThreshold = PlayerState.DEFAULT_SANITY_CRISIS_THRESHOLD,
    maxErosion = PlayerState.DEFAULT_EROSION_MAX,
    erosionLimit = PlayerState.DEFAULT_EROSION_CRISIS_LIMIT,
    attributeCap = 99,
  ) {
    this._sanityMax = maxi(1, maxSanity);
    this._sanity = clampi(sanityStart, 0, this._sanityMax);
    this._sanityCrisisThreshold = clampi(crisisThreshold, 0, this._sanityMax);
    this._erosionMax = maxi(1, maxErosion);
    this._erosionCrisisLimit = maxi(0, erosionLimit);
    this._attributes = new AttributeSet(attributes, attributeCap);
    this._money = maxi(0, startingMoney);
  }

  attribute(attributeName: string): number {
    return this._attributes.getValue(attributeName);
  }

  hasAttribute(attributeName: string): boolean {
    return this._attributes.has(attributeName);
  }

  attributesView(): Record<string, number> {
    return this._attributes.values();
  }

  attributeCap(): number {
    return this._attributes.maxValue();
  }

  attributesRef(): Record<string, number> {
    return this._attributes.refValues();
  }

  setAttributes(values: Record<string, unknown>): void {
    this._attributes.setValues(values);
  }

  applyAttribute(attributeName: string, delta: number, softCap = -1): StateResult {
    return this._attributes.applyDelta(attributeName, delta, softCap);
  }

  forceAttribute(attributeName: string, value: number): void {
    this._attributes.forceValue(attributeName, value);
  }

  money(): number {
    return this._money;
  }

  canAfford(amount: number): boolean {
    return amount >= 0 && this._money >= amount;
  }

  spendMoney(amount: number, reason = ""): StateResult {
    if (amount < 0) {
      return StateResult.failure("INVALID_AMOUNT", { amount });
    }
    if (this._money < amount) {
      return StateResult.failure("NOT_ENOUGH_MONEY", {
        need: amount,
        have: this._money,
        reason,
      });
    }
    const before = this._money;
    this._money -= amount;
    return StateResult.success({
      before,
      after: this._money,
      delta: -amount,
      reason,
    });
  }

  earnMoney(amount: number, reason = ""): StateResult {
    if (amount < 0) {
      return StateResult.failure("INVALID_AMOUNT", { amount });
    }
    const before = this._money;
    this._money += amount;
    return StateResult.success({
      before,
      after: this._money,
      delta: amount,
      reason,
    });
  }

  forceMoney(value: number): void {
    this._money = maxi(0, value);
  }

  sanity(): number {
    return this._sanity;
  }

  sanityMax(): number {
    return this._sanityMax;
  }

  sanityCrisisThreshold(): number {
    return this._sanityCrisisThreshold;
  }

  sanityCrisisStep(): number {
    return this._sanityCrisisStep;
  }

  isInSanityCrisis(): boolean {
    return this._sanityCrisisStep >= 0;
  }

  applySanity(delta: number, reason = ""): StateResult {
    if (delta === 0) {
      return StateResult.success({ before: this._sanity, after: this._sanity, delta: 0 });
    }
    const before = this._sanity;
    this._sanity = clampi(this._sanity + delta, 0, this._sanityMax);
    const result = StateResult.success({
      before,
      after: this._sanity,
      delta: this._sanity - before,
      reason,
    });
    if (
      this._sanityCrisisThreshold > 0 &&
      before > this._sanityCrisisThreshold &&
      this._sanity <= this._sanityCrisisThreshold
    ) {
      this._sanityCrisisStep = 0;
      result.withEvent("sanity_crisis_started", {
        threshold: this._sanityCrisisThreshold,
        sanity: this._sanity,
      });
    }
    if (this._sanity === 0) {
      result.withEvent("sanity_zero", { reason });
    }
    return result;
  }

  advanceSanityCrisis(): StateResult {
    if (this._sanityCrisisStep < 0) {
      return StateResult.failure("SANITY_CRISIS_NOT_ACTIVE");
    }
    this._sanityCrisisStep += 1;
    const finished = this._sanityCrisisStep >= 3;
    if (finished) {
      this._sanityCrisisStep = -1;
    }
    return StateResult.success({
      step: this._sanityCrisisStep,
      finished,
      sanity: this._sanity,
    });
  }

  forceSanity(value: number, crisisStep = -1): void {
    this._sanity = clampi(value, 0, this._sanityMax);
    this._sanityCrisisStep = crisisStep;
  }

  erosion(): number {
    return this._erosion;
  }

  erosionMax(): number {
    return this._erosionMax;
  }

  erosionCrisisCount(): number {
    return this._erosionCrisisCount;
  }

  erosionLocked(): boolean {
    return this._erosionLocked;
  }

  lockErosion(): void {
    this._erosionLocked = true;
    this._erosion = this._erosionMax;
  }

  advanceErosion(reason = ""): StateResult {
    if (this._erosion >= this._erosionMax) {
      return StateResult.success({ level: this._erosion, changed: false, reason });
    }
    this._erosion += 1;
    const result = StateResult.success({
      level: this._erosion,
      changed: true,
      reason,
    });
    if (this._erosion === 3) {
      const attributeResult = this.applyAttribute("intelligence", 1);
      result.withEvent("erosion_attribute_changed", {
        attribute: "intelligence",
        delta: 1,
        after: toInt(attributeResult.details.after, 0),
      });
    } else if (this._erosion === 4) {
      const attributeResult = this.applyAttribute("physique", -1);
      result.withEvent("erosion_attribute_changed", {
        attribute: "physique",
        delta: -1,
        after: toInt(attributeResult.details.after, 0),
      });
    }
    if (this._erosion >= this._erosionMax && this._erosionCrisisCount < this._erosionCrisisLimit) {
      this._erosionCrisisCount += 1;
      result.withEvent("erosion_crisis_triggered", {
        count: this._erosionCrisisCount,
        can_erase: this._erosionCrisisCount === 1,
      });
    }
    return result;
  }

  forceErosion(value: number, crisisCount = 0): void {
    if (this._erosionLocked) {
      this._erosion = this._erosionMax;
    } else {
      this._erosion = clampi(value, 0, this._erosionMax);
    }
    this._erosionCrisisCount = clampi(crisisCount, 0, this._erosionCrisisLimit);
  }

  toDictionary(): Record<string, unknown> {
    return {
      attributes: this._attributes.toDictionary(),
      attribute_cap: this.attributeCap(),
      money: this._money,
      sanity: this._sanity,
      sanity_max: this._sanityMax,
      sanity_crisis_threshold: this._sanityCrisisThreshold,
      sanity_crisis_step: this._sanityCrisisStep,
      erosion: this._erosion,
      erosion_max: this._erosionMax,
      erosion_crisis_limit: this._erosionCrisisLimit,
      erosion_crisis_count: this._erosionCrisisCount,
      erosion_locked: this._erosionLocked,
    };
  }

  copyForPreflight(): PlayerState {
    const copy = new PlayerState(
      this._attributes.values(),
      this._money,
      this._sanityMax,
      this._sanity,
      this._sanityCrisisThreshold,
      this._erosionMax,
      this._erosionCrisisLimit,
      this.attributeCap(),
    );
    copy._erosionLocked = this._erosionLocked;
    copy.forceErosion(this._erosion, this._erosionCrisisCount);
    copy.forceSanity(this._sanity, this._sanityCrisisStep);
    return copy;
  }

  static fromDictionary(
    data: Record<string, unknown>,
    defaultAttributeCap = 99,
  ): PlayerState {
    const rawAttributes = asDict(data.attributes);
    const state = new PlayerState(
      rawAttributes,
      toInt(data.money, 0),
      toInt(data.sanity_max, PlayerState.DEFAULT_SANITY_MAX),
      toInt(data.sanity, PlayerState.DEFAULT_SANITY_START),
      toInt(data.sanity_crisis_threshold, PlayerState.DEFAULT_SANITY_CRISIS_THRESHOLD),
      toInt(data.erosion_max, PlayerState.DEFAULT_EROSION_MAX),
      toInt(data.erosion_crisis_limit, PlayerState.DEFAULT_EROSION_CRISIS_LIMIT),
      toInt(data.attribute_cap, defaultAttributeCap),
    );
    if (data.erosion_locked ?? false) {
      state.lockErosion();
    }
    const rawErosion = data.erosion;
    if (isPlainObject(rawErosion)) {
      state.forceErosion(toInt(rawErosion.level, 0));
    } else {
      state.forceErosion(toInt(rawErosion, 0));
    }
    state.forceErosion(state.erosion(), toInt(data.erosion_crisis_count, 0));
    state.forceSanity(
      toInt(data.sanity, PlayerState.DEFAULT_SANITY_START),
      toInt(data.sanity_crisis_step, -1),
    );
    return state;
  }
}
