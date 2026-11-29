// Source: Myriad_Ruin/src/cards/runtime/target_state.gd

import { toStringArray } from "../gdcompat";

export class TargetState {
  private _targetId = "";
  private _occupiedBy: string[] = [];
  private _reservedBy = "";
  private _locked = false;
  private _lockReason = "";

  get targetId(): string {
    return this._targetId;
  }

  get occupiedBy(): string[] {
    return [...this._occupiedBy];
  }

  get reservedBy(): string {
    return this._reservedBy;
  }

  get locked(): boolean {
    return this._locked;
  }

  get lockReason(): string {
    return this._lockReason;
  }

  static create(targetId: string): TargetState {
    const state = new TargetState();
    state._targetId = targetId;
    return state;
  }

  occupy(instanceId: string): boolean {
    if (instanceId.length === 0 || this._occupiedBy.includes(instanceId)) {
      return false;
    }
    this._occupiedBy.push(instanceId);
    return true;
  }

  release(instanceId: string): boolean {
    const index = this._occupiedBy.indexOf(instanceId);
    if (index < 0) {
      return false;
    }
    this._occupiedBy.splice(index, 1);
    if (this._reservedBy === instanceId) {
      this._reservedBy = "";
    }
    return true;
  }

  clearOccupancy(): void {
    this._occupiedBy = [];
  }

  isOccupiedBy(instanceId: string): boolean {
    return this._occupiedBy.includes(instanceId);
  }

  occupiedCount(): number {
    return this._occupiedBy.length;
  }

  isFull(capacity: number): boolean {
    if (capacity <= 0) {
      return false;
    }
    return this._occupiedBy.length >= capacity;
  }

  setReservedBy(instanceId: string): void {
    this._reservedBy = instanceId;
  }

  setLocked(value: boolean, reason = ""): void {
    this._locked = value;
    this._lockReason = value ? reason : "";
  }

  toDictionary(): Record<string, unknown> {
    return {
      target_id: this._targetId,
      occupied_by: [...this._occupiedBy],
      reserved_by: this._reservedBy,
      locked: this._locked,
      lock_reason: this._lockReason,
    };
  }

  static fromDictionary(data: Record<string, unknown>): TargetState {
    const state = TargetState.create(String(data.target_id ?? ""));
    state._occupiedBy = toStringArray(data.occupied_by);
    state._reservedBy = String(data.reserved_by ?? "");
    state._locked = Boolean(data.locked ?? false);
    state._lockReason = String(data.lock_reason ?? "");
    return state;
  }

  copyForPreflight(): TargetState {
    const copy = TargetState.create(this._targetId);
    copy._occupiedBy = [...this._occupiedBy];
    copy._reservedBy = this._reservedBy;
    copy._locked = this._locked;
    copy._lockReason = this._lockReason;
    return copy;
  }
}
