// Source: Myriad_Ruin/src/cards/runtime/person_state.gd

import { asDict, clampi, deepClone, isPlainObject, toInt } from "../gdcompat";
import { AttributeSet } from "./attribute_set";

export class PersonState {
  static readonly DEFAULT_ATTRIBUTES: Record<string, number> = {
    physique: 2,
    intelligence: 2,
    immortal_art: 1,
    reputation: 1,
  };
  static readonly ATTRIBUTE_MIN = 0;
  static readonly ATTRIBUTE_MAX = 10;
  static readonly DEMAND_GRACE_MONTHS = 2;

  private _people: Record<string, Record<string, unknown>> = {};

  /** 这个定义的人是否已经在局里（once_only 用，2026-11-29）。 */
  hasDefinition(definitionId: string): boolean {
    for (const key of Object.keys(this._people)) {
      if (String(this._people[key]?.definition_id ?? '') === definitionId) {
        return true;
      }
    }
    return false;
  }

  add(personId: string, definitionId: string, data: Record<string, unknown> = {}): boolean {
    if (personId.length === 0 || definitionId.length === 0 || personId in this._people) {
      return false;
    }
    this._people[personId] = {
      person_id: personId,
      definition_id: definitionId,
      faction_id: "",
      role: "follower",
      origin: String(data.origin ?? ""),
      craft: String(data.craft ?? ""),
      guarantor: String(data.guarantor ?? ""),
      loyalty: toInt(data.loyalty, 0),
      expires_month: toInt(data.expires_month, -1),
      alive: true,
      quest_stage: 0,
      /** 每条支线各自的进度：{ "0": 1, "2": 3 }（v2 新增，旧档由 fromDictionary 迁移） */
      path_stages: {} as Record<string, number>,
      cleansed: false,
      attributes: PersonState._normalizeAttributes(data.attributes),
      path_branches: PersonState._normalizeBranches(data.path_branches),
      selected_path: -1,
      transformed_path: -1,
      demand: PersonState._dictionaryOrEmpty(data.demand),
      demand_fulfilled: Boolean(data.demand_fulfilled ?? false),
      demand_missed_months: 0,
      monthly_resource: PersonState._dictionaryOrEmpty(data.monthly_resource),
      substitute_used_month: -1,
      death_trigger: String(data.death_trigger ?? ""),
      departed: false,
    };
    return true;
  }

  has(personId: string): boolean {
    return personId in this._people;
  }

  entry(personId: string): Record<string, unknown> {
    const data = this._people[personId];
    return data ? deepClone(data) : {};
  }

  isAlive(personId: string): boolean {
    const data = this._people[personId];
    return data !== undefined && Boolean(data.alive ?? false);
  }

  isAssigned(personId: string): boolean {
    const data = this._people[personId];
    return (
      data !== undefined &&
      Boolean(data.alive ?? false) &&
      String(data.faction_id ?? "").length > 0
    );
  }

  assign(personId: string, factionId: string, role = ""): boolean {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return false;
    data.faction_id = factionId;
    if (role.length > 0) {
      data.role = role;
    }
    return true;
  }

  setGuarantor(personId: string, guarantorId: string): boolean {
    const data = this._people[personId];
    if (!data) return false;
    data.guarantor = guarantorId;
    return true;
  }

  /** 某条支线已完成折数（缺省 0） */
  stageOf(personId: string, pathIndex: number): number {
    const data = this._people[personId];
    if (!data) return 0;
    const stages = PersonState._normalizePathStages(data.path_stages);
    return toInt(stages[String(pathIndex)], 0);
  }

  /** 每条支线的进度快照，供视图层用 */
  pathStages(personId: string): Record<string, number> {
    const data = this._people[personId];
    if (!data) return {};
    return PersonState._normalizePathStages(data.path_stages);
  }

  /**
   * 推进某一条支线一折；返回该路的新折数。
   * pathIndex < 0 时退回 selected_path（再不行就第 0 条）。
   */
  advanceQuest(personId: string, pathIndex = -1): number {
    const data = this._people[personId];
    if (!data) return 0;
    const resolvedPath =
      pathIndex >= 0 ? pathIndex : toInt(data.selected_path, -1) >= 0 ? toInt(data.selected_path, -1) : 0;
    const stages = PersonState._normalizePathStages(data.path_stages);
    const next = toInt(stages[String(resolvedPath)], 0) + 1;
    stages[String(resolvedPath)] = next;
    data.path_stages = stages;
    data.selected_path = resolvedPath;
    // 兼容字段：quest_stage 跟随「当前路」
    data.quest_stage = next;
    return next;
  }

  /** 旧档迁移：把 selected_path + quest_stage 折算成 path_stages */
  migrateLegacyProgress(): number {
    let migrated = 0;
    for (const key of Object.keys(this._people)) {
      const data = this._people[key];
      if (!data) continue;
      const hasStages =
        data.path_stages !== undefined &&
        data.path_stages !== null &&
        Object.keys(asDict(data.path_stages)).length > 0;
      if (hasStages) continue;
      const selected = toInt(data.selected_path, -1);
      const legacyStage = toInt(data.quest_stage, 0);
      if (selected >= 0 && legacyStage > 0) {
        data.path_stages = { [String(selected)]: legacyStage };
        migrated++;
      } else {
        data.path_stages = {};
      }
    }
    return migrated;
  }

  private static _normalizePathStages(raw: unknown): Record<string, number> {
    const source = asDict(raw);
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(source)) {
      const pathIndex = toInt(key, -1);
      if (pathIndex < 0) continue;
      out[String(pathIndex)] = Math.max(0, toInt(value, 0));
    }
    return out;
  }

  personAttributes(personId: string): Record<string, number> {
    const data = this._people[personId];
    if (!data) return {};
    return PersonState._normalizeAttributes(data.attributes);
  }

  selectPath(personId: string, pathIndex: number): Record<string, unknown> {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return {};
    const branch = PersonState.findPathBranch(data, pathIndex);
    if (Object.keys(branch).length === 0) return {};
    data.selected_path = pathIndex;
    return branch;
  }

  transform(personId: string, pathIndex: number): Record<string, unknown> {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return {};
    const branch = PersonState.findPathBranch(data, pathIndex);
    if (Object.keys(branch).length === 0) return {};
    data.selected_path = pathIndex;
    if (toInt(data.transformed_path, -1) === pathIndex) {
      return branch;
    }
    const originValue = String(branch.origin ?? data.origin ?? "");
    const craftValue = String(branch.craft ?? data.craft ?? "");
    if (originValue.length > 0) data.origin = originValue;
    if (craftValue.length > 0) data.craft = craftValue;
    const attributes = PersonState._normalizeAttributes(data.attributes);
    const rawDeltas = asDict(branch.attribute_deltas);
    for (const [attributeName, deltaVal] of Object.entries(rawDeltas)) {
      if (!(AttributeSet.ATTRIBUTES as readonly string[]).includes(attributeName)) continue;
      attributes[attributeName] = clampi(
        toInt(attributes[attributeName], PersonState.ATTRIBUTE_MIN) + toInt(deltaVal, 0),
        PersonState.ATTRIBUTE_MIN,
        PersonState.ATTRIBUTE_MAX,
      );
    }
    data.attributes = attributes;
    data.monthly_resource = PersonState._dictionaryOrEmpty(branch.monthly_resource);
    data.death_trigger = String(branch.death_trigger ?? "");
    data.path_branch = deepClone(branch);
    data.transformed_path = pathIndex;
    return branch;
  }

  findPathBranchEntry(personId: string, pathIndex: number): Record<string, unknown> {
    const data = this._people[personId];
    if (!data) return {};
    return PersonState.findPathBranch(data, pathIndex);
  }

  applyAttribute(personId: string, attributeName: string, delta: number): Record<string, unknown> {
    const data = this._people[personId];
    if (!data || !(AttributeSet.ATTRIBUTES as readonly string[]).includes(attributeName)) {
      return {};
    }
    const attributes = PersonState._normalizeAttributes(data.attributes);
    const before = toInt(attributes[attributeName], PersonState.ATTRIBUTE_MIN);
    const after = clampi(before + delta, PersonState.ATTRIBUTE_MIN, PersonState.ATTRIBUTE_MAX);
    attributes[attributeName] = after;
    data.attributes = attributes;
    return {
      attribute: attributeName,
      before,
      after,
      delta: after - before,
    };
  }

  canFulfillDemand(personId: string): boolean {
    const data = this._people[personId];
    return (
      data !== undefined &&
      Boolean(data.alive ?? false) &&
      !(data.demand_fulfilled ?? false)
    );
  }

  fulfillDemand(personId: string): boolean {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return false;
    if (data.demand_fulfilled ?? false) return false;
    data.demand_fulfilled = true;
    data.demand_missed_months = 0;
    return true;
  }

  markDemandMissed(personId: string): number {
    const data = this._people[personId];
    if (!data) return 0;
    const next = toInt(data.demand_missed_months, 0) + 1;
    data.demand_missed_months = next;
    return next;
  }

  canSubstitute(personId: string, attributeName: string, minValue: number, month: number): boolean {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return false;
    if (toInt(data.substitute_used_month, -1) === month) return false;
    if (attributeName.length === 0) return true;
    if (!(AttributeSet.ATTRIBUTES as readonly string[]).includes(attributeName)) return false;
    const attributes = PersonState._normalizeAttributes(data.attributes);
    return toInt(attributes[attributeName], PersonState.ATTRIBUTE_MIN) >= minValue;
  }

  markSubstituteUsed(personId: string, month: number): boolean {
    const data = this._people[personId];
    if (!data || !(data.alive ?? false)) return false;
    data.substitute_used_month = month;
    return true;
  }

  markDead(personId: string, cleansed = false): boolean {
    const data = this._people[personId];
    if (!data) return false;
    data.alive = false;
    data.cleansed = cleansed;
    data.faction_id = "";
    return true;
  }

  markDeparted(personId: string, reason = ""): boolean {
    const data = this._people[personId];
    if (!data) return false;
    data.alive = false;
    data.departed = true;
    data.departure_reason = reason;
    data.faction_id = "";
    return true;
  }

  tickMonth(month: number): string[] {
    const expired: string[] = [];
    for (const [personId, data] of Object.entries(this._people)) {
      if (!(data.alive ?? false)) continue;
      const expires = toInt(data.expires_month, -1);
      if (expires >= 0 && month >= expires) {
        data.alive = false;
        data.faction_id = "";
        expired.push(personId);
      }
    }
    return expired;
  }

  assignedTo(factionId: string): string[] {
    const result: string[] = [];
    for (const [personId, data] of Object.entries(this._people)) {
      if (Boolean(data.alive ?? false) && String(data.faction_id ?? "") === factionId) {
        result.push(personId);
      }
    }
    return result;
  }

  aliveCount(): number {
    let count = 0;
    for (const data of Object.values(this._people)) {
      if (data.alive ?? false) count += 1;
    }
    return count;
  }

  view(): Record<string, unknown>[] {
    return Object.values(this._people).map((data) => deepClone(data));
  }

  toDictionary(): Record<string, unknown> {
    return { people: deepClone(this._people) };
  }

  static fromDictionary(data: Record<string, unknown>): PersonState {
    const state = new PersonState();
    const rawPeople = asDict(data.people);
    for (const [rawId, entryData] of Object.entries(rawPeople)) {
      if (isPlainObject(entryData)) {
        state._people[String(rawId)] = deepClone(entryData);
      }
    }
    // 存档 v1 的 people 没有 path_stages，这里就地折算成 v2 结构
    state.migrateLegacyProgress();
    return state;
  }

  copyForPreflight(): PersonState {
    return PersonState.fromDictionary(this.toDictionary());
  }

  static findPathBranch(data: Record<string, unknown>, pathIndex: number): Record<string, unknown> {
    const rawBranches = data.path_branches;
    if (!Array.isArray(rawBranches)) return {};
    for (const rawBranch of rawBranches) {
      if (!isPlainObject(rawBranch)) continue;
      if (toInt(rawBranch.path_index, -1) === pathIndex) {
        return deepClone(rawBranch);
      }
    }
    return {};
  }

  private static _normalizeAttributes(raw: unknown): Record<string, number> {
    const result: Record<string, number> = { ...PersonState.DEFAULT_ATTRIBUTES };
    if (isPlainObject(raw)) {
      for (const attributeName of AttributeSet.ATTRIBUTES) {
        if (attributeName in raw) {
          result[attributeName] = clampi(
            toInt(raw[attributeName], result[attributeName] ?? PersonState.ATTRIBUTE_MIN),
            PersonState.ATTRIBUTE_MIN,
            PersonState.ATTRIBUTE_MAX,
          );
        }
      }
    }
    return result;
  }

  private static _normalizeBranches(raw: unknown): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (Array.isArray(raw)) {
      for (const rawBranch of raw) {
        if (isPlainObject(rawBranch)) {
          result.push(deepClone(rawBranch));
        }
      }
    }
    return result;
  }

  private static _dictionaryOrEmpty(raw: unknown): Record<string, unknown> {
    return isPlainObject(raw) ? deepClone(raw) : {};
  }
}
