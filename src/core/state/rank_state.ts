// Source: Myriad_Ruin/src/cards/runtime/rank_state.gd

import { asDict, clampi, deepClone, maxi, toInt, toStringArray } from "../gdcompat";

export class RankState {
  static readonly TIER_CYAN = 1;
  static readonly TIER_VERMILION = 2;
  static readonly TIER_BLACK = 3;

  private _tiers: Record<string, number> = {};
  private _branches: Record<string, string[]> = {};
  private _guarantors: string[] = [];
  private _industry: Record<string, Record<string, unknown>> = {};
  private _internalEntries: Record<string, string> = {};
  private _permissions: Record<string, Record<string, boolean>> = {};

  tier(factionId: string): number {
    return toInt(this._tiers[factionId], 0);
  }

  setTier(factionId: string, value: number): void {
    this._tiers[factionId] = clampi(value, 0, RankState.TIER_BLACK);
  }

  private _maxTier(): number {
    let result = 0;
    for (const value of Object.values(this._tiers)) {
      result = maxi(result, toInt(value, 0));
    }
    return result;
  }

  extraSlotCount(): number {
    return this._maxTier() >= RankState.TIER_CYAN ? 1 : 0;
  }

  extraPersonHandLimit(): number {
    return this._maxTier() >= RankState.TIER_VERMILION ? 1 : 0;
  }

  canInsertContact(): boolean {
    return this._hasAnyPermission("insert_contact") || this._maxTier() >= RankState.TIER_VERMILION;
  }

  canSuppress(factionId: string): boolean {
    return (
      this.tier(factionId) >= RankState.TIER_VERMILION ||
      this.hasPermission(factionId, "suppress_pollution")
    );
  }

  hasInternalIntel(factionId: string): boolean {
    return (
      this.tier(factionId) >= RankState.TIER_VERMILION ||
      this.hasPermission(factionId, "internal_intel")
    );
  }

  setPermission(factionId: string, permission: string): void {
    if (factionId.length === 0 || permission.length === 0) return;
    const granted = this._permissions[factionId] ?? {};
    granted[permission] = true;
    this._permissions[factionId] = granted;
  }

  hasPermission(factionId: string, permission: string): boolean {
    const granted = this._permissions[factionId];
    return granted !== undefined && Boolean(granted[permission]);
  }

  private _hasAnyPermission(permission: string): boolean {
    for (const factionId of Object.keys(this._permissions)) {
      if (this.hasPermission(factionId, permission)) return true;
    }
    return false;
  }

  addBranch(factionId: string, branchId: string): void {
    const list = this._branches[factionId] ?? [];
    if (!list.includes(branchId)) {
      list.push(branchId);
    }
    this._branches[factionId] = list;
  }

  hasBranch(factionId: string, branchId: string): boolean {
    return (this._branches[factionId] ?? []).includes(branchId);
  }

  completedBranchIds(factionId: string): string[] {
    return [...(this._branches[factionId] ?? [])];
  }

  completedBranches(factionId: string): number {
    return (this._branches[factionId] ?? []).length;
  }

  addGuarantor(personId: string): void {
    if (personId.length === 0 || this._guarantors.includes(personId)) return;
    this._guarantors.push(personId);
  }

  guarantors(): string[] {
    return [...this._guarantors];
  }

  industry(factionId: string): Record<string, unknown> {
    const data = this._industry[factionId];
    return data ? deepClone(data) : {};
  }

  addIndustryProgress(factionId: string, henchmen: number, tasks: number): void {
    const current = this.industry(factionId);
    current.henchmen = toInt(current.henchmen, 0) + henchmen;
    current.tasks = toInt(current.tasks, 0) + tasks;
    this._industry[factionId] = current;
  }

  setInternalEntry(factionId: string, entry: string): void {
    this._internalEntries[factionId] = entry;
  }

  internalEntry(factionId: string): string {
    return this._internalEntries[factionId] ?? "";
  }

  view(): Record<string, unknown> {
    return {
      tiers: deepClone(this._tiers),
      branches: deepClone(this._branches),
      guarantors: this.guarantors(),
      industry: deepClone(this._industry),
      internal_entries: deepClone(this._internalEntries),
      permissions: deepClone(this._permissions),
      extra_slot_count: this.extraSlotCount(),
      extra_person_hand_limit: this.extraPersonHandLimit(),
    };
  }

  toDictionary(): Record<string, unknown> {
    return {
      tiers: deepClone(this._tiers),
      branches: deepClone(this._branches),
      guarantors: [...this._guarantors],
      industry: deepClone(this._industry),
      internal_entries: deepClone(this._internalEntries),
      permissions: deepClone(this._permissions),
    };
  }

  static fromDictionary(data: Record<string, unknown>): RankState {
    const state = new RankState();
    for (const [k, v] of Object.entries(asDict(data.tiers))) {
      state._tiers[k] = toInt(v, 0);
    }
    for (const [k, v] of Object.entries(asDict(data.branches))) {
      state._branches[k] = toStringArray(v);
    }
    for (const [k, v] of Object.entries(asDict(data.industry))) {
      state._industry[k] = deepClone(asDict(v));
    }
    for (const [k, v] of Object.entries(asDict(data.internal_entries))) {
      state._internalEntries[k] = String(v);
    }
    for (const [k, v] of Object.entries(asDict(data.permissions))) {
      const perms: Record<string, boolean> = {};
      for (const [pk, pv] of Object.entries(asDict(v))) {
        perms[pk] = Boolean(pv);
      }
      state._permissions[k] = perms;
    }
    state._guarantors = toStringArray(data.guarantors);
    return state;
  }

  copyForPreflight(): RankState {
    return RankState.fromDictionary(this.toDictionary());
  }
}
