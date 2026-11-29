// Source: Myriad_Ruin/src/cards/runtime/vision_state.gd

import { asDict, deepClone, isPlainObject, maxi, toInt } from "../gdcompat";

export class VisionState {
  static readonly SOURCE_ORIGIN = "origin";
  static readonly SOURCE_CLUE = "clue";
  static readonly SOURCE_LEGACY = "legacy";
  static readonly FLAW_TOTAL = 3;

  private _originFaction = "";
  private _factionVision: Record<string, Record<string, unknown>> = {};
  private _pendingClues: Record<string, unknown>[] = [];
  private _nodeClues: Record<string, number> = {};
  private _nodeTradeCounts: Record<string, number> = {};
  private _factionFlaws: Record<string, string[]> = {};

  initializeOrigin(factionId: string): void {
    this._originFaction = factionId;
    if (factionId.length === 0) return;
    this._factionVision[factionId] = {
      source: VisionState.SOURCE_ORIGIN,
      visible_until_month: -1,
    };
  }

  originFaction(): string {
    return this._originFaction;
  }

  reveal(factionId: string, source: string, month: number, durationMonths = 1): void {
    if (factionId.length === 0) return;
    const permanent =
      source === VisionState.SOURCE_ORIGIN ||
      source === VisionState.SOURCE_LEGACY ||
      durationMonths < 0;
    this._factionVision[factionId] = {
      source,
      visible_until_month: permanent ? -1 : month + maxi(0, durationMonths - 1),
    };
  }

  maintain(factionId: string, month: number): boolean {
    if (factionId.length === 0 || factionId === this._originFaction) {
      return false;
    }
    this._factionVision[factionId] = {
      source: VisionState.SOURCE_CLUE,
      visible_until_month: month + 1,
    };
    return true;
  }

  isVisible(factionId: string, month: number): boolean {
    if (factionId.length === 0) return false;
    if (factionId === this._originFaction) return true;
    const entry = this._factionVision[factionId];
    if (!entry) return false;
    const untilMonth = toInt(entry.visible_until_month, -1);
    return untilMonth < 0 || untilMonth >= month;
  }

  visibleFactions(month: number): string[] {
    const result: string[] = [];
    for (const factionId of Object.keys(this._factionVision)) {
      if (this.isVisible(factionId, month)) {
        result.push(factionId);
      }
    }
    return result;
  }

  sourceOf(factionId: string): string {
    if (factionId === this._originFaction) {
      return VisionState.SOURCE_ORIGIN;
    }
    const entry = this._factionVision[factionId];
    return entry ? String(entry.source ?? "") : "";
  }

  visibleUntil(factionId: string): number {
    const entry = this._factionVision[factionId];
    return entry ? toInt(entry.visible_until_month, 0) : 0;
  }

  queueClue(factionId: string, nodeId: string, availableMonth: number): void {
    if (factionId.length === 0) return;
    this._pendingClues.push({
      faction_id: factionId,
      node_id: nodeId,
      available_month: availableMonth,
    });
  }

  advanceMonth(month: number): { delivered: Record<string, unknown>[]; darkened: string[] } {
    const delivered: Record<string, unknown>[] = [];
    const remaining: Record<string, unknown>[] = [];
    for (const clue of this._pendingClues) {
      if (toInt(clue.available_month, 0) <= month) {
        const factionId = String(clue.faction_id ?? "");
        this.reveal(factionId, VisionState.SOURCE_CLUE, month, 1);
        delivered.push(deepClone(clue));
      } else {
        remaining.push(clue);
      }
    }
    this._pendingClues = remaining;
    const darkened: string[] = [];
    for (const key of Object.keys(this._factionVision)) {
      if (key === this._originFaction) continue;
      if (!this.isVisible(key, month)) {
        delete this._factionVision[key];
        darkened.push(key);
      }
    }
    return { delivered, darkened };
  }

  pendingClues(): Record<string, unknown>[] {
    return deepClone(this._pendingClues);
  }

  addNodeClue(nodeId: string, amount = 1): void {
    if (nodeId.length === 0) return;
    this._nodeClues[nodeId] = maxi(0, this.nodeClueCount(nodeId) + amount);
  }

  nodeClueCount(nodeId: string): number {
    return toInt(this._nodeClues[nodeId], 0);
  }

  totalNodeClues(): number {
    let total = 0;
    for (const value of Object.values(this._nodeClues)) {
      total += toInt(value, 0);
    }
    return total;
  }

  isNodeVisible(nodeId: string, required = 1): boolean {
    return this.nodeClueCount(nodeId) >= maxi(1, required);
  }

  isBlackMarketVisible(): boolean {
    return this.totalNodeClues() >= 2;
  }

  isLocationVisible(locationId: string): boolean {
    if (locationId === "black_market") {
      return this.isBlackMarketVisible();
    }
    return true;
  }

  recordTrade(nodeId: string): void {
    if (nodeId.length === 0) return;
    this._nodeTradeCounts[nodeId] = this.tradeCount(nodeId) + 1;
  }

  tradeCount(nodeId: string): number {
    return toInt(this._nodeTradeCounts[nodeId], 0);
  }

  isPatron(nodeId: string): boolean {
    return this.tradeCount(nodeId) >= 3;
  }

  addFlaw(factionId: string, flawId: string): boolean {
    if (factionId.length === 0 || flawId.length === 0) return false;
    const collected = this.flaws(factionId);
    if (collected.includes(flawId)) return false;
    collected.push(flawId);
    this._factionFlaws[factionId] = collected;
    return true;
  }

  flaws(factionId: string): string[] {
    const raw = this._factionFlaws[factionId];
    if (!Array.isArray(raw)) return [];
    return raw.filter((v) => v.length > 0);
  }

  flawCount(factionId: string): number {
    return this.flaws(factionId).length;
  }

  hasAllFlaws(factionId: string): boolean {
    return this.flawCount(factionId) >= VisionState.FLAW_TOTAL;
  }

  clearFlaws(factionId: string): void {
    if (factionId.length === 0) return;
    delete this._factionFlaws[factionId];
  }

  toDictionary(): Record<string, unknown> {
    const flawCopy: Record<string, string[]> = {};
    for (const [factionId, entry] of Object.entries(this._factionFlaws)) {
      flawCopy[factionId] = [...entry];
    }
    return {
      origin_faction: this._originFaction,
      faction_vision: deepClone(this._factionVision),
      pending_clues: deepClone(this._pendingClues),
      node_clues: deepClone(this._nodeClues),
      node_trade_counts: deepClone(this._nodeTradeCounts),
      faction_flaws: flawCopy,
    };
  }

  copyForPreflight(): VisionState {
    const copy = new VisionState();
    copy._originFaction = this._originFaction;
    copy._factionVision = deepClone(this._factionVision);
    copy._pendingClues = deepClone(this._pendingClues);
    copy._nodeClues = deepClone(this._nodeClues);
    copy._nodeTradeCounts = deepClone(this._nodeTradeCounts);
    for (const [k, v] of Object.entries(this._factionFlaws)) {
      copy._factionFlaws[k] = [...v];
    }
    return copy;
  }

  static fromDictionary(data: Record<string, unknown>): VisionState {
    const state = new VisionState();
    state._originFaction = String(data.origin_faction ?? "");
    const rawVision = asDict(data.faction_vision);
    for (const [factionId, entry] of Object.entries(rawVision)) {
      if (isPlainObject(entry)) {
        state._factionVision[factionId] = deepClone(entry);
      }
    }
    if (Array.isArray(data.pending_clues)) {
      for (const rawClue of data.pending_clues) {
        if (isPlainObject(rawClue)) {
          state._pendingClues.push(deepClone(rawClue));
        }
      }
    }
    const rawNodeClues = asDict(data.node_clues);
    for (const [k, v] of Object.entries(rawNodeClues)) {
      state._nodeClues[k] = toInt(v, 0);
    }
    const rawTrades = asDict(data.node_trade_counts);
    for (const [k, v] of Object.entries(rawTrades)) {
      state._nodeTradeCounts[k] = toInt(v, 0);
    }
    const rawFlaws = asDict(data.faction_flaws);
    for (const [factionId, entry] of Object.entries(rawFlaws)) {
      if (!Array.isArray(entry)) continue;
      const collected: string[] = [];
      for (const value of entry) {
        const s = String(value);
        if (s.length > 0) collected.push(s);
      }
      state._factionFlaws[factionId] = collected;
    }
    return state;
  }
}
