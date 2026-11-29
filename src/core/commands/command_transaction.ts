// Source: Myriad_Ruin/src/core/command/command_transaction.gd

import { RunState } from "../state/run_state";

export class CommandTransaction {
  private _snapshot: RunState | null = null;
  private _active = false;

  begin(state: RunState | null): boolean {
    if (state === null) {
      return false;
    }
    this._snapshot = RunState.fromDictionary(state.toDictionary(), state.ruleConfig);
    this._active = this._snapshot !== null;
    return this._active;
  }

  commit(): void {
    this._snapshot = null;
    this._active = false;
  }

  rollback(state: RunState | null): boolean {
    if (!this._active || this._snapshot === null || state === null) {
      return false;
    }
    state.restoreFrom(this._snapshot);
    this._snapshot = null;
    this._active = false;
    return true;
  }

  isActive(): boolean {
    return this._active;
  }
}
