// Source: Myriad_Ruin/src/cards/runtime/endgame_state.gd

import type { RuleConfig } from "../content/rule_config";
import { asDict, clampi, deepClone, maxi, toInt, toStringArray } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import { StateResult } from "./state_result";

export class EndgameState {
  static readonly KIND_DARK = "dark";
  static readonly KIND_PERSON = "person";
  static readonly KIND_ITEM = "item";
  static readonly INVESTMENT_KINDS: readonly string[] = [
    EndgameState.KIND_DARK,
    EndgameState.KIND_PERSON,
    EndgameState.KIND_ITEM,
  ];

  private _nonAttack: Record<string, unknown> = {
    invested_dark: 0,
    invested_person: 0,
    invested_item: 0,
    dragon_tamed: false,
    declared: false,
    resolved: false,
  };
  private _lowPollutionMonths = 0;
  private _evidenceIds: string[] = [];
  private _runEnded = false;
  private _endingId = "";
  private _takeoverPressure = 0;
  private _truthExposed = false;
  private _glanceUsed = false;

  invested(kind: string): number {
    return toInt(this._nonAttack[`invested_${kind}`], 0);
  }

  invest(kind: string, count: number): StateResult {
    if (!EndgameState.INVESTMENT_KINDS.includes(kind)) {
      return StateResult.failure(CardErrorCodes.NON_ATTACK_INVESTMENT_INVALID, { kind });
    }
    if (count <= 0) {
      return StateResult.success({ kind, count: 0, changed: false });
    }
    if (this._nonAttack.resolved ?? false) {
      return StateResult.failure(CardErrorCodes.NON_ATTACK_ALREADY_DECLARED, {
        reason: "resolved",
      });
    }
    const key = `invested_${kind}`;
    const before = toInt(this._nonAttack[key], 0);
    const after = before + count;
    this._nonAttack[key] = after;
    const details: Record<string, unknown> = {
      kind,
      from: before,
      to: after,
      changed: true,
    };
    return StateResult.success(details).withEvent("non_attack_invested", details);
  }

  dragonTamed(): boolean {
    return Boolean(this._nonAttack.dragon_tamed ?? false);
  }

  setDragonTamed(value: boolean): StateResult {
    this._nonAttack.dragon_tamed = value;
    const details: Record<string, unknown> = { dragon_tamed: value };
    return StateResult.success(details).withEvent("non_attack_dragon_tamed", details);
  }

  declared(): boolean {
    return Boolean(this._nonAttack.declared ?? false);
  }

  resolved(): boolean {
    return Boolean(this._nonAttack.resolved ?? false);
  }

  markDeclared(): StateResult {
    this._nonAttack.declared = true;
    return StateResult.success({ declared: true });
  }

  markResolved(endingId: string): StateResult {
    this._nonAttack.resolved = true;
    return StateResult.success({ resolved: true, ending: endingId });
  }

  attackScore(rules: RuleConfig | null = null): number {
    const darkValue = rules !== null ? rules.nonAttackDarkValue : 10;
    const personValue = rules !== null ? rules.nonAttackPersonValue : 5;
    const itemValue = rules !== null ? rules.nonAttackItemValue : 5;
    return (
      this.invested(EndgameState.KIND_DARK) * darkValue +
      this.invested(EndgameState.KIND_PERSON) * personValue +
      this.invested(EndgameState.KIND_ITEM) * itemValue
    );
  }

  nonAttackView(): Record<string, unknown> {
    return deepClone(this._nonAttack);
  }

  lowPollutionMonths(): number {
    return this._lowPollutionMonths;
  }

  noteLowPollutionMonth(): number {
    this._lowPollutionMonths += 1;
    return this._lowPollutionMonths;
  }

  resetLowPollutionMonths(): void {
    this._lowPollutionMonths = 0;
  }

  evidenceIds(): string[] {
    return [...this._evidenceIds];
  }

  addEvidence(evidenceId: string): boolean {
    if (evidenceId.length === 0 || this._evidenceIds.includes(evidenceId)) {
      return false;
    }
    this._evidenceIds.push(evidenceId);
    return true;
  }

  hasEvidence(evidenceId: string): boolean {
    return this._evidenceIds.includes(evidenceId);
  }

  takeoverPressure(): number {
    return this._takeoverPressure;
  }

  addTakeoverPressure(amount = 1): number {
    this._takeoverPressure = clampi(this._takeoverPressure + amount, 0, 3);
    return this._takeoverPressure;
  }

  resetTakeoverPressure(): void {
    this._takeoverPressure = 0;
  }

  bLineTakeoverActive(): boolean {
    return this._takeoverPressure >= 3;
  }

  truthExposed(): boolean {
    return this._truthExposed;
  }

  markTruthExposed(): void {
    this._truthExposed = true;
  }

  glanceUsed(): boolean {
    return this._glanceUsed;
  }

  markGlanceUsed(): void {
    this._glanceUsed = true;
  }

  isRunEnded(): boolean {
    return this._runEnded;
  }

  endingId(): string {
    return this._endingId;
  }

  conclude(endingId: string): void {
    this._runEnded = true;
    this._endingId = endingId;
  }

  toDictionary(): Record<string, unknown> {
    return {
      non_attack: deepClone(this._nonAttack),
      low_pollution_months: this._lowPollutionMonths,
      evidence_ids: [...this._evidenceIds],
      run_ended: this._runEnded,
      ending_id: this._endingId,
      takeover_pressure: this._takeoverPressure,
      truth_exposed: this._truthExposed,
      glance_used: this._glanceUsed,
    };
  }

  static fromDictionary(data: Record<string, unknown>): EndgameState {
    const state = new EndgameState();
    const rawNonAttack = asDict(data.non_attack);
    for (const key of Object.keys(state._nonAttack)) {
      if (key in rawNonAttack) {
        state._nonAttack[key] = deepClone(rawNonAttack[key]);
      }
    }
    state._lowPollutionMonths = maxi(0, toInt(data.low_pollution_months, 0));
    state._evidenceIds = [];
    for (const evidenceId of toStringArray(data.evidence_ids)) {
      if (evidenceId.length > 0 && !state._evidenceIds.includes(evidenceId)) {
        state._evidenceIds.push(evidenceId);
      }
    }
    state._endingId = String(data.ending_id ?? "");
    state._runEnded = Boolean(data.run_ended ?? false);
    state._takeoverPressure = clampi(toInt(data.takeover_pressure, 0), 0, 3);
    state._truthExposed = Boolean(data.truth_exposed ?? false);
    state._glanceUsed = Boolean(data.glance_used ?? false);
    return state;
  }

  copyForPreflight(): EndgameState {
    return EndgameState.fromDictionary(this.toDictionary());
  }
}
