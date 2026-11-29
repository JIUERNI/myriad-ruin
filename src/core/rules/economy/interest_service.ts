// Source: Myriad_Ruin/src/cards/rules/economy/interest_service.gd

import { asDict, deepClone } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";

export class InterestService {
  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  onMonthStart(month: number): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.success({ issued: false });
    }
    const result = this._state.economy.issueIfDue(
      month,
      this._state.worldStage,
      this._state.ruleConfig,
    );
    this._record(result, month);
    return result;
  }

  onMonthEnd(month: number): Record<string, unknown> {
    if (this._state === null || !this._state.economy) {
      return { settled: false, agent_death: false };
    }
    const result = this._state.economy.settleDue(
      month,
      this._state.player,
      this._state.ruleConfig,
    );
    this._record(result, month);
    const details = deepClone(result.details);
    details.ok = result.ok;
    return details;
  }

  pay(): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const result = this._state.economy.pay(this._state.player);
    if (result.ok) {
      this._state.advanceRevision();
      this._record(result, this._state.month);
    }
    return result;
  }

  view(): Record<string, unknown> {
    if (this._state === null || !this._state.economy) {
      return InterestService._emptyView();
    }
    const result = this._state.economy.view();
    result.months_left = this._state.economy.monthsLeft(this._state.month);
    return result;
  }

  private static _emptyView(): Record<string, unknown> {
    return {
      active: false,
      amount: 0,
      issued_month: 0,
      due_month: 0,
      last_issued_month: -1,
      paid_count: 0,
      overdue_count: 0,
      months_left: 0,
    };
  }

  private _record(result: StateResult, month: number): void {
    if (this._state === null) {
      return;
    }
    for (const event of result.events) {
      const payload = deepClone(asDict(event.payload));
      payload.month = month;
      this._state.recordEvent(String(event.kind ?? "interest_event"), payload);
    }
  }
}
