// Source: Myriad_Ruin/src/cards/runtime/faction_deck_state.gd

import { clampi, isPlainObject, toInt, toStringArray } from "../gdcompat";
import { FactionCondition } from "./faction_condition";
import { FactionDeckEntry } from "./faction_deck_entry";

export class FactionDeckState {
  condition: FactionCondition = new FactionCondition();
  factionId = "";

  private _queue: FactionDeckEntry[] = [];
  private _discardPile: FactionDeckEntry[] = [];
  private _faceUp: FactionDeckEntry | null = null;
  private _played: FactionDeckEntry[] = [];
  private _internalMonthEntry: FactionDeckEntry | null = null;
  private _lastBatchMonth = -1;
  private _upgradeSpecialPool: string[] = [];
  private _permanentlyRemovedSpecialEntryIds: string[] = [];
  private _initialized = false;

  get queue(): FactionDeckEntry[] {
    return [...this._queue];
  }

  get discardPile(): FactionDeckEntry[] {
    return [...this._discardPile];
  }

  get faceUp(): FactionDeckEntry | null {
    return this._faceUp;
  }

  get played(): FactionDeckEntry[] {
    return [...this._played];
  }

  get internalMonthEntry(): FactionDeckEntry | null {
    return this._internalMonthEntry;
  }

  get lastBatchMonth(): number {
    return this._lastBatchMonth;
  }

  get power(): number {
    return this.condition.power();
  }
  set power(value: number) {
    this.condition.setPower(value);
  }

  get pollution(): number {
    return this.condition.pollution();
  }
  set pollution(value: number) {
    this.condition.setPollution(value);
  }

  get upgradeLevel(): number {
    return this.condition.upgradeLevel();
  }
  set upgradeLevel(value: number) {
    this.condition.setUpgradeLevel(value);
  }

  get upgradeSpecialPool(): string[] {
    return [...this._upgradeSpecialPool];
  }

  get permanentlyRemovedSpecialEntryIds(): string[] {
    return [...this._permanentlyRemovedSpecialEntryIds];
  }

  get collapsed(): boolean {
    return this.condition.collapsed();
  }
  set collapsed(value: boolean) {
    this.condition.setCollapsed(value);
  }

  get collapsePropagated(): boolean {
    return this.condition.collapsePropagated();
  }
  set collapsePropagated(value: boolean) {
    this.condition.setCollapsePropagated(value);
  }

  get alert(): number {
    return this.condition.alert();
  }
  set alert(value: number) {
    this.condition.setAlert(value);
  }

  get stance(): string {
    return this.condition.stance();
  }
  set stance(value: string) {
    this.condition.setStance(value);
  }

  get initialized(): boolean {
    return this._initialized;
  }

  setQueue(entries: FactionDeckEntry[]): void {
    this._queue = [...entries];
  }

  clearQueue(): void {
    this._queue = [];
  }

  appendQueueEntry(entry: FactionDeckEntry): void {
    this._queue.push(entry);
  }

  popQueueFront(): FactionDeckEntry | null {
    return this._queue.length > 0 ? (this._queue.shift() ?? null) : null;
  }

  popQueueBack(): FactionDeckEntry | null {
    return this._queue.length > 0 ? (this._queue.pop() ?? null) : null;
  }

  insertQueueEntry(position: number, entry: FactionDeckEntry): void {
    const idx = clampi(position, 0, this._queue.length);
    this._queue.splice(idx, 0, entry);
  }

  eraseQueueEntry(entry: FactionDeckEntry): void {
    const idx = this._queue.indexOf(entry);
    if (idx >= 0) {
      this._queue.splice(idx, 1);
    }
  }

  resizeQueue(size: number): void {
    this._queue.length = clampi(size, 0, this._queue.length);
  }

  setDiscardPile(entries: FactionDeckEntry[]): void {
    this._discardPile = [...entries];
  }

  clearDiscardPile(): void {
    this._discardPile = [];
  }

  appendDiscardEntry(entry: FactionDeckEntry): void {
    this._discardPile.push(entry);
  }

  setFaceUp(entry: FactionDeckEntry | null): void {
    this._faceUp = entry;
  }

  clearFaceUp(): void {
    this._faceUp = null;
  }

  appendPlayedEntry(entry: FactionDeckEntry): void {
    this._played.push(entry);
  }

  clearPlayed(): void {
    this._played = [];
  }

  setInternalMonthEntry(entry: FactionDeckEntry | null): void {
    this._internalMonthEntry = entry;
  }

  clearInternalMonthEntry(): void {
    this._internalMonthEntry = null;
  }

  setLastBatchMonth(month: number): void {
    this._lastBatchMonth = month;
  }

  addUpgradeSpecial(cardId: string): void {
    if (cardId.length === 0 || this._upgradeSpecialPool.includes(cardId)) return;
    this._upgradeSpecialPool.push(cardId);
  }

  setUpgradeSpecialPool(cardIds: string[]): void {
    this._upgradeSpecialPool = [...cardIds];
  }

  clearUpgradeSpecialPool(): void {
    this._upgradeSpecialPool = [];
  }

  addPermanentlyRemovedSpecial(entryId: string): void {
    if (entryId.length === 0 || this._permanentlyRemovedSpecialEntryIds.includes(entryId)) return;
    this._permanentlyRemovedSpecialEntryIds.push(entryId);
  }

  markInitialized(): void {
    this._initialized = true;
  }

  toDictionary(includeQueue = false): Record<string, unknown> {
    const playedEntries = this._played.map((entry) => entry.toDictionary());
    const discardEntries = this._discardPile.map((entry) => entry.toDictionary());
    const result: Record<string, unknown> = {
      faction_id: this.factionId,
      queue_count: this._queue.length,
      face_up: this._faceUp ? this._faceUp.toDictionary() : {},
      played: playedEntries,
      played_count: this._played.length,
      discard_pile: discardEntries,
      last_batch_month: this._lastBatchMonth,
      power: this.power,
      pollution: this.pollution,
      upgrade_level: this.upgradeLevel,
      upgrade_special_pool: [...this._upgradeSpecialPool],
      permanently_removed_special_entry_ids: [...this._permanentlyRemovedSpecialEntryIds],
      collapsed: this.collapsed,
      collapse_propagated: this.collapsePropagated,
      alert: this.alert,
      stance: this.stance,
      initialized: this._initialized,
    };
    if (includeQueue) {
      result.queue = this._queue.map((entry) => entry.toDictionary());
      result.internal_month_entry = this._internalMonthEntry
        ? this._internalMonthEntry.toDictionary()
        : {};
    }
    return result;
  }

  static fromDictionary(data: Record<string, unknown>): FactionDeckState {
    const state = new FactionDeckState();
    state.factionId = String(data.faction_id ?? "");
    if (Array.isArray(data.queue)) {
      for (const rawEntry of data.queue) {
        if (isPlainObject(rawEntry)) {
          state.appendQueueEntry(FactionDeckEntry.fromDictionary(rawEntry));
        }
      }
    }
    if (Array.isArray(data.discard_pile)) {
      for (const rawEntry of data.discard_pile) {
        if (isPlainObject(rawEntry)) {
          state.appendDiscardEntry(FactionDeckEntry.fromDictionary(rawEntry));
        }
      }
    }
    if (Array.isArray(data.played)) {
      for (const rawEntry of data.played) {
        if (isPlainObject(rawEntry)) {
          state.appendPlayedEntry(FactionDeckEntry.fromDictionary(rawEntry));
        }
      }
    }
    if (isPlainObject(data.face_up) && Object.keys(data.face_up).length > 0) {
      state.setFaceUp(FactionDeckEntry.fromDictionary(data.face_up));
    }
    if (
      isPlainObject(data.internal_month_entry) &&
      Object.keys(data.internal_month_entry).length > 0
    ) {
      state.setInternalMonthEntry(FactionDeckEntry.fromDictionary(data.internal_month_entry));
    }
    state.setLastBatchMonth(toInt(data.last_batch_month, -1));
    state.pollution = toInt(data.pollution, 0);
    state.upgradeLevel = toInt(data.upgrade_level, 0);
    for (const rawId of toStringArray(data.upgrade_special_pool)) {
      state.addUpgradeSpecial(rawId);
    }
    for (const rawId of toStringArray(data.permanently_removed_special_entry_ids)) {
      state.addPermanentlyRemovedSpecial(rawId);
    }
    state.collapsed = Boolean(data.collapsed ?? false);
    state.power = toInt(data.power, FactionCondition.DEFAULT_POWER_START);
    state.collapsePropagated = Boolean(data.collapse_propagated ?? false);
    state.alert = toInt(data.alert, 0);
    state.stance = String(data.stance ?? "");
    if (data.initialized ?? false) {
      state.markInitialized();
    }
    return state;
  }

  copyForPreflight(): FactionDeckState {
    const copy = new FactionDeckState();
    copy.factionId = this.factionId;
    for (const entry of this._queue) {
      copy.appendQueueEntry(entry.copyEntry());
    }
    for (const entry of this._discardPile) {
      copy.appendDiscardEntry(entry.copyEntry());
    }
    copy.setFaceUp(this._faceUp ? this._faceUp.copyEntry() : null);
    for (const entry of this._played) {
      copy.appendPlayedEntry(entry.copyEntry());
    }
    copy.setInternalMonthEntry(
      this._internalMonthEntry ? this._internalMonthEntry.copyEntry() : null,
    );
    copy.setLastBatchMonth(this._lastBatchMonth);
    copy.pollution = this.pollution;
    copy.upgradeLevel = this.upgradeLevel;
    copy.setUpgradeSpecialPool(this._upgradeSpecialPool);
    for (const entryId of this._permanentlyRemovedSpecialEntryIds) {
      copy.addPermanentlyRemovedSpecial(entryId);
    }
    copy.collapsed = this.collapsed;
    copy.power = this.power;
    copy.collapsePropagated = this.collapsePropagated;
    copy.alert = this.alert;
    copy.stance = this.stance;
    if (this._initialized) {
      copy.markInitialized();
    }
    return copy;
  }
}
