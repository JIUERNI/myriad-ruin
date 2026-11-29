// Source: Myriad_Ruin/src/cards/runtime/flow_state.gd

import { deepClone, toInt } from "../gdcompat";
import { RunFlags } from "./run_flags";

export class FlowState extends RunFlags {
  static readonly KEY_MONTH_FLOW = "month_flow";
  static readonly KEY_MONTH_END_RESOLUTION = "month_end_resolution";
  static readonly KEY_MONTH_EVENTS = "month_events";
  static readonly KEY_SEEN_EVENTS = "seen_events";
  static readonly KEY_MONTH_EVENT_GENERATION_MONTH = "month_event_generation_month";
  static readonly KEY_MONTH_REPORT = "month_report";
  static readonly KEY_MONTH_START_SNAPSHOT = "month_start_snapshot";
  static readonly KEY_DARK_RECOVERY = "month_flow_dark_recovery";
  static readonly KEY_RUN_ENDED = "run_ended";
  static readonly KEY_ENDING = "ending";
  static readonly KEY_UNLOCKED_FACTIONS = "unlocked_factions";
  static readonly KEY_FACTION_RELATIONS_PENDING = "faction_relations_pending";
  static readonly KEY_FACTION_ADJACENCY = "faction_adjacency";
  static readonly KEY_WORLD_WILL = "world_will";
  static readonly KEY_NON_ATTACK_WEAKENED = "non_attack_weakened";
  static readonly KEY_RETIRE_REQUESTED = "retire_requested";

  static readonly ALL_KEYS: readonly string[] = [
    FlowState.KEY_MONTH_FLOW,
    FlowState.KEY_MONTH_END_RESOLUTION,
    FlowState.KEY_MONTH_EVENTS,
    FlowState.KEY_SEEN_EVENTS,
    FlowState.KEY_MONTH_EVENT_GENERATION_MONTH,
    FlowState.KEY_MONTH_REPORT,
    FlowState.KEY_MONTH_START_SNAPSHOT,
    FlowState.KEY_DARK_RECOVERY,
    FlowState.KEY_RUN_ENDED,
    FlowState.KEY_ENDING,
    FlowState.KEY_UNLOCKED_FACTIONS,
    FlowState.KEY_FACTION_RELATIONS_PENDING,
    FlowState.KEY_FACTION_ADJACENCY,
    FlowState.KEY_WORLD_WILL,
    FlowState.KEY_NON_ATTACK_WEAKENED,
    FlowState.KEY_RETIRE_REQUESTED,
  ];

  monthFlow(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_MONTH_FLOW);
  }

  setMonthFlow(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_MONTH_FLOW, newValue);
  }

  monthEndResolution(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_MONTH_END_RESOLUTION);
  }

  setMonthEndResolution(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_MONTH_END_RESOLUTION, newValue);
  }

  monthEvents(): unknown[] {
    return this.array(FlowState.KEY_MONTH_EVENTS);
  }

  setMonthEvents(newValue: unknown[]): void {
    this.setValue(FlowState.KEY_MONTH_EVENTS, newValue);
  }

  monthEventGenerationMonth(): number {
    return this.intValue(FlowState.KEY_MONTH_EVENT_GENERATION_MONTH, -1);
  }

  setMonthEventGenerationMonth(newValue: number): void {
    this.setValue(FlowState.KEY_MONTH_EVENT_GENERATION_MONTH, newValue);
  }

  seenEventIds(): string[] {
    const raw = this._flags[FlowState.KEY_SEEN_EVENTS];
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => String(item));
  }

  hasSeenEvent(eventId: string): boolean {
    return this.seenEventIds().includes(eventId);
  }

  markEventSeen(eventId: string): void {
    if (eventId.length === 0) return;
    const seen = this.seenEventIds();
    if (seen.includes(eventId)) return;
    seen.push(eventId);
    this._flags[FlowState.KEY_SEEN_EVENTS] = seen;
  }

  monthReport(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_MONTH_REPORT);
  }

  setMonthReport(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_MONTH_REPORT, newValue);
  }

  darkRecovery(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_DARK_RECOVERY);
  }

  setDarkRecovery(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_DARK_RECOVERY, newValue);
  }

  runEnded(): boolean {
    return Boolean(this.value(FlowState.KEY_RUN_ENDED, false));
  }

  setRunEnded(newValue: boolean): void {
    this.setValue(FlowState.KEY_RUN_ENDED, newValue);
  }

  ending(): string {
    return String(this.value(FlowState.KEY_ENDING, ""));
  }

  setEnding(newValue: string): void {
    this.setValue(FlowState.KEY_ENDING, newValue);
  }

  unlockedFactions(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_UNLOCKED_FACTIONS);
  }

  setUnlockedFactions(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_UNLOCKED_FACTIONS, newValue);
  }

  factionRelationsPending(): unknown[] {
    return this.array(FlowState.KEY_FACTION_RELATIONS_PENDING);
  }

  setFactionRelationsPending(newValue: unknown[]): void {
    this.setValue(FlowState.KEY_FACTION_RELATIONS_PENDING, deepClone(newValue));
  }

  setFactionNextAudit(factionId: string, newValue: unknown): void {
    this.setValue(`${RunFlags.PREFIX_FACTION_NEXT_AUDIT}${factionId}`, newValue);
  }

  setFactionNextAuditKind(factionId: string, newValue: string): void {
    this.setValue(`${RunFlags.PREFIX_FACTION_NEXT_AUDIT_KIND}${factionId}`, newValue);
  }

  setFaceUpDisabledMonth(factionId: string, month: number): void {
    this.setValue(`${RunFlags.PREFIX_FACE_UP_DISABLED_MONTH}${factionId}`, month);
  }

  setNoDrawMonth(factionId: string, month: number): void {
    this.setValue(`${RunFlags.PREFIX_NO_DRAW_MONTH}${factionId}`, month);
  }

  setPendingDarkSeed(factionId: string, newValue: Record<string, unknown>): void {
    this.setValue(`${RunFlags.PREFIX_PENDING_DARK_SEED}${factionId}`, newValue);
  }

  setNextMonthPreview(factionId: string, newValue: Record<string, unknown>): void {
    this.setValue(`${RunFlags.PREFIX_NEXT_MONTH_PREVIEW}${factionId}`, newValue);
  }

  setLastMonth(flagKey: string, month: number): void {
    this.setValue(`${RunFlags.PREFIX_LAST_MONTH}${flagKey}`, month);
  }

  setLocationClosedUntil(locationId: string, month: number): void {
    this.setValue(`${FlowState.PREFIX_LOCATION_CLOSED_UNTIL}${locationId}`, month);
  }

  isLocationClosed(locationId: string, month: number): boolean {
    return toInt(this.value(`${FlowState.PREFIX_LOCATION_CLOSED_UNTIL}${locationId}`, -1), -1) >= month;
  }

  lastMonth(flagKey: string): number {
    return this.intValue(`${RunFlags.PREFIX_LAST_MONTH}${flagKey}`, -1);
  }

  setDarkNameErased(factionId: string, mark: string): void {
    this.setValue(`dark_name_erased:${factionId}`, mark);
  }

  crisisErosionSeenCount(): number {
    return this.intValue("crisis_erosion_seen_count", 0);
  }

  setCrisisErosionSeenCount(newValue: number): void {
    this.setValue("crisis_erosion_seen_count", newValue);
  }

  factionRelation(factionA: string, factionB: string): number {
    return this.intValue(this._relationKey(factionA, factionB), 0);
  }

  applyFactionRelation(factionA: string, factionB: string, delta: number): number {
    const key = this._relationKey(factionA, factionB);
    const nextValue = this.intValue(key, 0) + delta;
    this.setValue(key, nextValue);
    return nextValue;
  }

  private _relationKey(factionA: string, factionB: string): string {
    const first = factionA < factionB ? factionA : factionB;
    const second = factionA < factionB ? factionB : factionA;
    return `${RunFlags.PREFIX_FACTION_RELATION}${first}|${second}`;
  }

  worldWill(): Record<string, unknown> {
    return this.dictionary(FlowState.KEY_WORLD_WILL);
  }

  setWorldWill(newValue: Record<string, unknown>): void {
    this.setValue(FlowState.KEY_WORLD_WILL, newValue);
  }

  eraseWorldWill(): void {
    this.erase(FlowState.KEY_WORLD_WILL);
  }

  nonAttackWeakened(): boolean {
    return Boolean(this.value(FlowState.KEY_NON_ATTACK_WEAKENED, false));
  }

  setNonAttackWeakened(newValue: boolean): void {
    this.setValue(FlowState.KEY_NON_ATTACK_WEAKENED, newValue);
  }

  retireRequested(): boolean {
    return Boolean(this.value(FlowState.KEY_RETIRE_REQUESTED, false));
  }

  setRetireRequested(newValue: boolean): void {
    this.setValue(FlowState.KEY_RETIRE_REQUESTED, newValue);
  }

  static registeredKeys(): string[] {
    return [...FlowState.ALL_KEYS];
  }
}
