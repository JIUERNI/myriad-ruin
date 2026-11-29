// Source: Myriad_Ruin/src/cards/rules/economy/sanctum_witness_service.gd

import type { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";

export class SanctumWitnessService {
  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  private _rules(): RuleConfig | null {
    return this._state !== null ? this._state.ruleConfig : null;
  }

  activate(): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    this._state.economy.activateSanctum();
    const details = { active: true };
    return StateResult.success(details).withEvent("sanctum_contract_activated", details);
  }

  addWitness(amount: number): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const rules = this._rules();
    const limit = rules !== null ? rules.witnessHandLimit : 5;
    const result = this._state.economy.addWitness(amount, limit);
    this._record(result, this._state.month);
    return result;
  }

  sellWitness(amount: number): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const rules = this._rules();
    const price = rules !== null ? rules.witnessMarketPrice : 3;
    const interval = rules !== null ? rules.witnessSellNormalcyInterval : 3;
    const result = this._state.economy.sellWitness(amount, price, this._state.player, interval);
    if (result.ok) {
      this._state.advanceRevision();
      this._record(result, this._state.month);
    }
    return result;
  }

  onMonthEnd(month: number): Record<string, unknown> {
    if (
      this._state === null ||
      !this._state.economy ||
      !this._state.economy.isSanctumActive()
    ) {
      return { settled: false, named_death: false };
    }
    const rules = this._rules();
    const perMonth = rules !== null ? rules.witnessPerMonth : 3;
    const settlement = this._state.economy.settleMonthlyWitness(this._state.player, perMonth);
    this._record(settlement, month);
    const details = deepClone(settlement.details);
    if (this._state.economy.isNamedOverdue(month)) {
      details.named_death = true;
      details.death_reason = "sanctum_heard";
      this._state.recordEvent("sanctum_heard", {
        month,
        due_month: this._state.economy.namedDueMonth(),
      });
    } else {
      details.named_death = false;
    }
    return details;
  }

  triggerNamed(month: number): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const result = this._state.economy.triggerNamed(month);
    this._record(result, month);
    return result;
  }

  deferNamed(): StateResult {
    if (this._state === null || !this._state.economy) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const rules = this._rules();
    const cost = rules !== null ? rules.sanctumDeferCost : 5;
    const result = this._state.economy.deferNamedNumber(this._state.player, cost);
    if (result.ok) {
      this._state.advanceRevision();
      this._record(result, this._state.month);
    }
    return result;
  }

  view(): Record<string, unknown> {
    if (this._state === null || !this._state.economy) {
      return { active: false };
    }
    return this._state.economy.sanctumView();
  }

  private _record(result: StateResult, month: number): void {
    if (this._state === null) {
      return;
    }
    for (const event of result.events) {
      const payload = deepClone(asDict(event.payload));
      payload.month = month;
      this._state.recordEvent(String(event.kind ?? "sanctum_event"), payload);
    }
  }
}
