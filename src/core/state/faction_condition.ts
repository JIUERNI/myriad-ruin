// Source: Myriad_Ruin/src/cards/runtime/faction_condition.gd

import { clampi, maxi, toInt } from "../gdcompat";
import { StateResult } from "./state_result";

export class FactionCondition {
  static readonly DEFAULT_POWER_START = 50;
  static readonly DEFAULT_POWER_MAX = 100;

  private _pollution = 0;
  private _power: number = FactionCondition.DEFAULT_POWER_START;
  private _powerMax: number = FactionCondition.DEFAULT_POWER_MAX;
  private _upgradeLevel = 0;
  private _collapsed = false;
  private _collapsePropagated = false;
  private _alert = 0;
  private _stance = "";

  constructor(
    powerStart = FactionCondition.DEFAULT_POWER_START,
    maxPower = FactionCondition.DEFAULT_POWER_MAX,
  ) {
    this._powerMax = maxi(1, maxPower);
    this._power = clampi(powerStart, 0, this._powerMax);
  }

  configureLimits(startPower: number, maxPower: number, resetCurrent = false): void {
    this._powerMax = maxi(1, maxPower);
    if (resetCurrent) {
      this._power = clampi(startPower, 0, this._powerMax);
    } else {
      this._power = clampi(this._power, 0, this._powerMax);
    }
  }

  pollution(): number {
    return this._pollution;
  }

  power(): number {
    return this._power;
  }

  powerMax(): number {
    return this._powerMax;
  }

  upgradeLevel(): number {
    return this._upgradeLevel;
  }

  collapsed(): boolean {
    return this._collapsed;
  }

  collapsePropagated(): boolean {
    return this._collapsePropagated;
  }

  alert(): number {
    return this._alert;
  }

  stance(): string {
    return this._stance;
  }

  setPollution(value: number): void {
    this._pollution = value;
  }

  setPower(value: number): void {
    this._power = this._collapsed ? 0 : clampi(value, 0, this._powerMax);
  }

  setUpgradeLevel(value: number): void {
    this._upgradeLevel = value;
  }

  setCollapsed(value: boolean): void {
    this._collapsed = value;
    if (value) {
      this._power = 0;
    }
  }

  setCollapsePropagated(value: boolean): void {
    this._collapsePropagated = value;
  }

  setAlert(value: number): void {
    this._alert = value;
  }

  setStance(value: string): void {
    this._stance = value;
  }

  addPollution(amount: number, collapseThreshold = 100): StateResult {
    const before = this._pollution;
    this._pollution = maxi(0, this._pollution + amount);
    return StateResult.success({
      before,
      after: this._pollution,
      delta: this._pollution - before,
      collapse_reached: this._pollution >= collapseThreshold && !this._collapsed,
    });
  }

  suppressPollution(amount: number): StateResult {
    return this.addPollution(-amount, 101);
  }

  applyPower(delta: number, reason: string, month = -1): StateResult {
    if (this._collapsed) {
      return StateResult.success({
        from: 0,
        to: 0,
        delta: 0,
        reason,
        month,
        changed: false,
        collapsed: true,
      });
    }
    const before = this._power;
    this._power = clampi(this._power + delta, 0, this._powerMax);
    const payload: Record<string, unknown> = {
      from: before,
      to: this._power,
      delta: this._power - before,
      reason,
      month,
      changed: this._power !== before,
    };
    return StateResult.success(payload).withEvent("faction_power_changed", payload);
  }

  markCollapsed(): StateResult {
    this._collapsed = true;
    this._power = 0;
    return StateResult.success({ collapsed: true, power: 0 });
  }

  toDictionary(): Record<string, unknown> {
    return {
      pollution: this._pollution,
      power: this._power,
      power_max: this._powerMax,
      upgrade_level: this._upgradeLevel,
      collapsed: this._collapsed,
      collapse_propagated: this._collapsePropagated,
      alert: this._alert,
      stance: this._stance,
    };
  }

  static fromDictionary(data: Record<string, unknown>): FactionCondition {
    const condition = new FactionCondition(
      toInt(data.power, FactionCondition.DEFAULT_POWER_START),
      toInt(data.power_max, FactionCondition.DEFAULT_POWER_MAX),
    );
    condition._pollution = toInt(data.pollution, 0);
    condition._upgradeLevel = toInt(data.upgrade_level, 0);
    condition._collapsePropagated = Boolean(data.collapse_propagated ?? false);
    condition._alert = toInt(data.alert, 0);
    condition._stance = String(data.stance ?? "");
    if (data.collapsed ?? false) {
      condition.markCollapsed();
    }
    return condition;
  }

  copyForPreflight(): FactionCondition {
    return FactionCondition.fromDictionary(this.toDictionary());
  }
}
