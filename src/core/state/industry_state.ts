// Source: Myriad_Ruin/src/cards/runtime/industry_state.gd

import { asDict, deepClone, isPlainObject, maxi, toInt } from "../gdcompat";

export class IndustryState {
  private _industries: Record<string, Record<string, unknown>> = {};

  establish(factionId: string, industryId: string, henchmen = 0, tasks = 0): void {
    if (factionId.length === 0 || industryId.length === 0) return;
    let current = this._industries[factionId];
    if (!current) {
      current = {
        faction_id: factionId,
        industry_id: industryId,
        henchmen: 0,
        tasks: 0,
        level: 0,
        active: true,
        raided_count: 0,
      };
    }
    current.industry_id = industryId;
    current.henchmen = toInt(current.henchmen, 0) + maxi(0, henchmen);
    current.tasks = toInt(current.tasks, 0) + maxi(0, tasks);
    this._industries[factionId] = current;
  }

  hasIndustry(factionId: string): boolean {
    return factionId in this._industries;
  }

  industry(factionId: string): Record<string, unknown> {
    const entry = this._industries[factionId];
    return entry ? deepClone(entry) : {};
  }

  isActive(factionId: string): boolean {
    const data = this._industries[factionId];
    return data !== undefined && Boolean(data.active ?? false);
  }

  addProgress(factionId: string, henchmen: number, tasks: number): void {
    const data = this._industries[factionId];
    if (!data) return;
    data.henchmen = toInt(data.henchmen, 0) + maxi(0, henchmen);
    data.tasks = toInt(data.tasks, 0) + maxi(0, tasks);
  }

  raid(factionId: string): boolean {
    const data = this._industries[factionId];
    if (!data || !(data.active ?? false)) return false;
    data.active = false;
    data.raided_count = toInt(data.raided_count, 0) + 1;
    return true;
  }

  tickMonth(): string[] {
    const producing: string[] = [];
    for (const [factionId, data] of Object.entries(this._industries)) {
      if (!(data.active ?? false)) {
        data.active = true;
        continue;
      }
      producing.push(factionId);
    }
    return producing;
  }

  view(): Record<string, Record<string, unknown>> {
    return deepClone(this._industries);
  }

  toDictionary(): Record<string, unknown> {
    return { industries: deepClone(this._industries) };
  }

  static fromDictionary(data: Record<string, unknown>): IndustryState {
    const state = new IndustryState();
    const rawIndustries = asDict(data.industries);
    for (const [rawId, entry] of Object.entries(rawIndustries)) {
      if (isPlainObject(entry)) {
        state._industries[String(rawId)] = deepClone(entry);
      }
    }
    return state;
  }

  copyForPreflight(): IndustryState {
    return IndustryState.fromDictionary(this.toDictionary());
  }
}
