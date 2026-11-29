// Source: Myriad_Ruin/src/cards/runtime/item_state.gd

import { asDict, deepClone, isPlainObject } from "../gdcompat";

export class ItemState {
  private _items: Record<string, Record<string, unknown>> = {};

  add(instanceId: string, definitionId: string, subtype = "", factionId = ""): boolean {
    if (instanceId.length === 0 || definitionId.length === 0 || instanceId in this._items) {
      return false;
    }
    this._items[instanceId] = {
      instance_id: instanceId,
      definition_id: definitionId,
      subtype,
      faction_id: factionId,
      consumed: false,
    };
    return true;
  }

  has(instanceId: string): boolean {
    return instanceId in this._items;
  }

  entry(instanceId: string): Record<string, unknown> {
    const data = this._items[instanceId];
    return data ? deepClone(data) : {};
  }

  isSpecial(instanceId: string): boolean {
    const data = this._items[instanceId];
    return data !== undefined && String(data.subtype ?? "") === "special";
  }

  count(): number {
    return Object.keys(this._items).length;
  }

  findSpecial(factionId = ""): string {
    for (const [instanceId, entryData] of Object.entries(this._items)) {
      if (Boolean(entryData.consumed ?? false) || String(entryData.subtype ?? "") !== "special") {
        continue;
      }
      if (factionId.length === 0 || String(entryData.faction_id ?? "") === factionId) {
        return instanceId;
      }
    }
    return "";
  }

  consume(instanceId: string): boolean {
    const data = this._items[instanceId];
    if (!data || Boolean(data.consumed ?? false)) {
      return false;
    }
    data.consumed = true;
    return true;
  }

  remove(instanceId: string): boolean {
    if (!(instanceId in this._items)) {
      return false;
    }
    delete this._items[instanceId];
    return true;
  }

  toDictionary(): Record<string, unknown> {
    return { items: deepClone(this._items) };
  }

  static fromDictionary(data: Record<string, unknown>): ItemState {
    const state = new ItemState();
    const rawItems = asDict(data.items);
    for (const [rawId, entryValue] of Object.entries(rawItems)) {
      if (isPlainObject(entryValue)) {
        state._items[String(rawId)] = deepClone(entryValue);
      }
    }
    return state;
  }

  copyForPreflight(): ItemState {
    return ItemState.fromDictionary(this.toDictionary());
  }
}
