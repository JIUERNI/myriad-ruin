// Source: Myriad_Ruin/src/cards/runtime/economy_state.gd

import type { RuleConfig } from "../content/rule_config";
import { asDict, deepClone, floori, maxi, mini, toInt } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import { StageService } from "../rules/stage/stage_service";
import type { PlayerState } from "./player_state";
import { StateResult } from "./state_result";

export class EconomyState {
  private _interest: Record<string, unknown> = {
    active: false,
    amount: 0,
    issued_month: 0,
    due_month: 0,
    last_issued_month: -1,
    paid_count: 0,
    overdue_count: 0,
  };
  private _sanctum: Record<string, unknown> = {
    active: false,
    witness_segments: 0,
    sold_total: 0,
    normalcy_count: 0,
    named_active: false,
    named_due_month: 0,
    missing_memory_count: 0,
  };

  isActive(): boolean {
    return Boolean(this._interest.active ?? false);
  }

  amount(): number {
    return toInt(this._interest.amount, 0);
  }

  dueMonth(): number {
    return toInt(this._interest.due_month, 0);
  }

  monthsLeft(month: number): number {
    if (!this.isActive()) return 0;
    return maxi(0, this.dueMonth() - month);
  }

  view(): Record<string, unknown> {
    const result = deepClone(this._interest);
    result.months_left = this.monthsLeft(toInt(this._interest.issued_month, 0));
    return result;
  }

  issueIfDue(month: number, worldStage: string, rules: RuleConfig | null): StateResult {
    if (rules === null || worldStage === StageService.EARLY) {
      return StateResult.success({ issued: false });
    }
    if (this.isActive()) {
      return StateResult.success({ issued: false });
    }
    const last = toInt(this._interest.last_issued_month, -1);
    if (last >= 0 && month - last < rules.interestPeriodMonths) {
      return StateResult.success({ issued: false });
    }
    this._interest.active = true;
    this._interest.amount = rules.interestAmount;
    this._interest.issued_month = month;
    this._interest.due_month = month + rules.interestDeadlineMonths;
    this._interest.last_issued_month = month;
    const details: Record<string, unknown> = {
      issued: true,
      amount: rules.interestAmount,
      issued_month: month,
      due_month: toInt(this._interest.due_month, 0),
    };
    return StateResult.success(details).withEvent("interest_issued", details);
  }

  pay(player: PlayerState | null): StateResult {
    if (!this.isActive()) {
      return StateResult.failure(CardErrorCodes.INTEREST_NOT_ACTIVE);
    }
    const due = this.amount();
    if (player === null || !player.canAfford(due)) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: due,
        available: player !== null ? player.money() : 0,
      });
    }
    const paid = player.spendMoney(due, "pay_interest");
    if (!paid.ok) {
      return paid;
    }
    this._interest.active = false;
    this._interest.paid_count = toInt(this._interest.paid_count, 0) + 1;
    const details: Record<string, unknown> = {
      paid: due,
      money_left: player.money(),
      paid_count: toInt(this._interest.paid_count, 0),
      last_issued_month: toInt(this._interest.last_issued_month, -1),
    };
    return StateResult.success(details).withEvent("interest_paid", details);
  }

  settleDue(month: number, player: PlayerState | null, rules: RuleConfig | null): StateResult {
    if (!this.isActive() || month < this.dueMonth()) {
      return StateResult.success({ settled: false, agent_death: false });
    }
    this._interest.active = false;
    this._interest.overdue_count = toInt(this._interest.overdue_count, 0) + 1;
    const penalty = rules !== null ? rules.interestOverduePhysiquePenalty : 15;
    const before = player !== null ? player.attribute("physique") : 0;
    const details: Record<string, unknown> = {
      settled: true,
      overdue_count: toInt(this._interest.overdue_count, 0),
      physique_before: before,
      penalty,
    };
    if (player === null || before < penalty) {
      details.agent_death = true;
      details.physique_after = before;
      return StateResult.success(details).withEvent("interest_overdue", details);
    }
    player.applyAttribute("physique", -penalty);
    details.agent_death = false;
    details.physique_after = player.attribute("physique");
    return StateResult.success(details).withEvent("interest_overdue", details);
  }

  activateSanctum(): void {
    this._sanctum.active = true;
  }

  isSanctumActive(): boolean {
    return Boolean(this._sanctum.active ?? false);
  }

  witnessSegments(): number {
    return toInt(this._sanctum.witness_segments, 0);
  }

  isNamed(): boolean {
    return Boolean(this._sanctum.named_active ?? false);
  }

  namedDueMonth(): number {
    return toInt(this._sanctum.named_due_month, 0);
  }

  isNamedOverdue(month: number): boolean {
    return this.isNamed() && month >= this.namedDueMonth();
  }

  sanctumView(): Record<string, unknown> {
    return deepClone(this._sanctum);
  }

  addWitness(requested: number, limit: number): StateResult {
    if (!this.isSanctumActive() || requested <= 0) {
      return StateResult.success({ added: 0, segments: this.witnessSegments() });
    }
    const before = this.witnessSegments();
    this._sanctum.witness_segments = mini(before + requested, maxi(0, limit));
    const added = this.witnessSegments() - before;
    const details: Record<string, unknown> = {
      added,
      segments: this.witnessSegments(),
      limit,
    };
    return StateResult.success(details).withEvent("sanctum_witness_added", details);
  }

  sellWitness(
    requested: number,
    moneyPerSegment: number,
    player: PlayerState | null,
    interval: number,
  ): StateResult {
    if (!this.isSanctumActive() || requested <= 0) {
      return StateResult.success({ sold: 0, money_gained: 0 });
    }
    const available = this.witnessSegments();
    const sold = mini(requested, available);
    if (sold <= 0) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_CONTACTS, {
        required: requested,
        available: 0,
      });
    }
    this._sanctum.witness_segments = available - sold;
    const soldTotalBefore = toInt(this._sanctum.sold_total, 0);
    const soldTotalAfter = soldTotalBefore + sold;
    this._sanctum.sold_total = soldTotalAfter;
    const gained = sold * moneyPerSegment;
    if (player !== null) {
      player.earnMoney(gained, "sanctum_witness_sale");
    }
    let normalcyTriggered = 0;
    const step = maxi(1, interval);
    const afterSteps = floori(soldTotalAfter / step);
    const beforeSteps = floori(soldTotalBefore / step);
    if (afterSteps > beforeSteps) {
      normalcyTriggered = afterSteps - beforeSteps;
      this._sanctum.normalcy_count = toInt(this._sanctum.normalcy_count, 0) + normalcyTriggered;
    }
    const details: Record<string, unknown> = {
      sold,
      money_gained: gained,
      sold_total: soldTotalAfter,
      normalcy_triggered: normalcyTriggered,
      normalcy_count: toInt(this._sanctum.normalcy_count, 0),
      segments: this.witnessSegments(),
    };
    const result = StateResult.success(details).withEvent("sanctum_witness_sold", details);
    if (normalcyTriggered > 0) {
      result.withEvent("sanctum_normalcy_triggered", {
        count: toInt(this._sanctum.normalcy_count, 0),
        sold_total: soldTotalAfter,
      });
    }
    return result;
  }

  settleMonthlyWitness(player: PlayerState | null, perMonth: number): StateResult {
    if (!this.isSanctumActive()) {
      return StateResult.success({ settled: false, missing: 0 });
    }
    const required = maxi(0, perMonth);
    const available = this.witnessSegments();
    const paid = mini(available, required);
    const missing = required - paid;
    this._sanctum.witness_segments = available - paid;
    if (missing > 0) {
      this._sanctum.missing_memory_count =
        toInt(this._sanctum.missing_memory_count, 0) + missing;
      if (player !== null) {
        player.applySanity(-missing, "sanctum_memory_drain");
      }
    }
    const details: Record<string, unknown> = {
      settled: true,
      paid,
      missing,
      segments: this.witnessSegments(),
      memory_loss: toInt(this._sanctum.missing_memory_count, 0),
    };
    return StateResult.success(details).withEvent("sanctum_witness_settled", details);
  }

  triggerNamed(month: number): StateResult {
    this._sanctum.named_active = true;
    this._sanctum.named_due_month = month + 1;
    const details: Record<string, unknown> = {
      named_due_month: toInt(this._sanctum.named_due_month, 0),
    };
    return StateResult.success(details).withEvent("sanctum_named", details);
  }

  deferNamedNumber(player: PlayerState | null, cost: number): StateResult {
    if (!this.isNamed()) {
      return StateResult.failure(CardErrorCodes.SANCTUM_NOT_NAMED);
    }
    if (player === null || !player.canAfford(cost)) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: cost,
        available: player !== null ? player.money() : 0,
      });
    }
    const paid = player.spendMoney(cost, "sanctum_defer_number");
    if (!paid.ok) {
      return paid;
    }
    this._sanctum.named_due_month = this.namedDueMonth() + 1;
    const details: Record<string, unknown> = {
      cost,
      named_due_month: this.namedDueMonth(),
      money_left: player.money(),
    };
    return StateResult.success(details).withEvent("sanctum_number_deferred", details);
  }

  clearNamed(): void {
    this._sanctum.named_active = false;
    this._sanctum.named_due_month = 0;
  }

  toDictionary(): Record<string, unknown> {
    const data = deepClone(this._interest);
    data.sanctum = deepClone(this._sanctum);
    return data;
  }

  static fromDictionary(data: Record<string, unknown>): EconomyState {
    const state = new EconomyState();
    for (const key of Object.keys(state._interest)) {
      if (key in data) {
        state._interest[key] = deepClone(data[key]);
      }
    }
    const rawSanctum = asDict(data.sanctum);
    for (const key of Object.keys(state._sanctum)) {
      if (key in rawSanctum) {
        state._sanctum[key] = deepClone(rawSanctum[key]);
      }
    }
    return state;
  }

  copyForPreflight(): EconomyState {
    return EconomyState.fromDictionary(this.toDictionary());
  }
}
