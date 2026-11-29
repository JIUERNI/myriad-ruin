// Source: Myriad_Ruin/src/cards/runtime/run_state.gd

import { RuleConfig } from "../content/rule_config";
import { asDict, deepClone, isPlainObject, maxi, toInt, toStringArray } from "../gdcompat";
import { RngStream } from "../rng/rng_stream";
import { StageService } from "../rules/stage/stage_service";
import { CardInstance } from "./card_instance";
import { EconomyState } from "./economy_state";
import { EndgameState } from "./endgame_state";
import { EventLog } from "./event_log";
import { ExposureLedger } from "./exposure_ledger";
import { FactionDeckState } from "./faction_deck_state";
import { FlowState } from "./flow_state";
import { IndustryState } from "./industry_state";
import { ItemState } from "./item_state";
import { PersonState } from "./person_state";
import { PlayerState } from "./player_state";
import { RankState } from "./rank_state";
import { TargetState } from "./target_state";
import { VisionState } from "./vision_state";

export const RUN_RNG_STREAMS = [
  "action_deck",
  "checks",
  "effects",
  "faction_deck",
  "dark_acquisition",
  "events",
  "clues", "clue_total_earned", "suppress_counts",
] as const;

export class RunState {
  static readonly PHASE_MONTH_START = "month_start";
  static readonly PHASE_FACTION_REVEAL = "faction_reveal";
  static readonly PHASE_DRAW = "draw";
  static readonly PHASE_PLACEMENT = "placement";
  static readonly PHASE_RESOLUTION = "resolution";
  static readonly PHASE_EVENT = "event";
  static readonly PHASE_MONTH_EVENT_RESPONSE = "month_event_response";
  static readonly PHASE_MONTH_REPORT = "month_report";
  static readonly PHASE_MONTH_END = "month_end";

  static readonly OWNER_PLAYER = "player";

  static readonly PREFLIGHT_COPIED_FIELDS: readonly string[] = [
    "month",
    "phase",
    "world_stage",
    "lineage_id",
    "revision",
    "hand",
    "action_draw_pile",
    "action_discard_pile",
    "action_budget",
    "money",
    "attributes",
    "sanity",
    "player",
    "clue_count",
    "false_clue_count",
    "contact_grants",
    "rumor_count",
    "last_faction_intel",
    "_next_instance_serial",
    "card_use_counts_this_month",
    "flags",
    "erosion",
    "exposure",
    "vision",
    "instances",
    "faction_decks",
    "pending_dark_detonations",
    "pending_effects",
    "rng_streams",
    "root_seed",
    "rule_config",
    "economy",
    "ranks",
    "endgame",
    "persons",
    "items",
    "industry",
    "dark_inserts_total",
    "dark_inserts_by_faction",
    "months_without_dark",
  ];

  static readonly PREFLIGHT_EXCLUDED_FIELDS: readonly string[] = [
    "event_log",
    "resolution_history",
    "dark_inserts_this_month",
    "targets",
  ];

  month = 1;
  phase: string = RunState.PHASE_MONTH_START;
  worldStage: string = StageService.EARLY;
  lineageId = "";
  revision = 0;
  hand: string[] = [];
  /** 暗牌仓：不占手牌的暗牌（2026-11-28） */
  darkVault: string[] = [];
  actionDrawPile: string[] = [];
  actionDiscardPile: string[] = [];
  instances: Record<string, CardInstance> = {};
  targets: Record<string, TargetState> = {};
  factionDecks: Record<string, FactionDeckState> = {};
  exposure: ExposureLedger;
  vision: VisionState;
  economy: EconomyState = new EconomyState();
  ranks: RankState = new RankState();
  endgame: EndgameState = new EndgameState();
  persons: PersonState = new PersonState();
  items: ItemState = new ItemState();
  industry: IndustryState = new IndustryState();
  player: PlayerState;
  actionBudget = 0;

  get money(): number {
    return this.player ? this.player.money() : 0;
  }
  set money(value: number) {
    if (this.player) this.player.forceMoney(value);
  }

  get attributes(): Record<string, number> {
    return this.player ? this.player.attributesRef() : {};
  }
  set attributes(value: Record<string, number>) {
    if (this.player) this.player.setAttributes(value);
  }

  get sanity(): number {
    return this.player ? this.player.sanity() : 0;
  }
  set sanity(value: number) {
    if (this.player) this.player.forceSanity(value);
  }

  get erosion(): Record<string, unknown> {
    return this.erosionView();
  }

  clueCount = 0;
  /** 累计获得过的线索（花掉的也算，2026-11-29） */
  clueTotalEarned = 0;
  /** 每家压制过几次污染（2026-11-29） */
  suppressCounts: Record<string, number> = {};
  falseClueCount = 0;
  contactGrants = 0;
  rumorCount = 0;
  lastFactionIntel: Record<string, unknown> = {};
  resolutionHistory: Record<string, unknown>[] = [];
  rootSeed = 1;
  rngStreams: Record<string, RngStream> = {};
  darkInsertsThisMonth = 0;
  darkInsertsTotal = 0;
  darkInsertsByFaction: Record<string, number> = {};
  monthsWithoutDark = 0;
  cardUseCountsThisMonth: Record<string, number> = {};
  flags: Record<string, unknown> = {};
  flow: FlowState;
  eventLog: EventLog;
  pendingDarkDetonations: Record<string, unknown>[] = [];
  pendingEffects: Record<string, unknown>[] = [];
  ruleConfig: RuleConfig | null = null;
  private _nextInstanceSerial = 1;

  constructor(ruleConfig: RuleConfig | null = null, month = 1, rootSeed = 1) {
    this.ruleConfig = ruleConfig;
    this.month = month;
    this.rootSeed = rootSeed;
    for (const streamName of RUN_RNG_STREAMS) {
      this.rngStreams[streamName] = new RngStream(this.rootSeed, streamName);
    }
    this.exposure = new ExposureLedger();
    this.vision = new VisionState();
    this.eventLog = new EventLog();
    this.flow = new FlowState(this.flags);

    let sanityMax = RuleConfig.DEFAULT_SANITY_MAX;
    let sanityStart = RuleConfig.DEFAULT_SANITY_START;
    let sanityThreshold = RuleConfig.DEFAULT_SANITY_CRISIS_THRESHOLD;
    let erosionMax = RuleConfig.DEFAULT_EROSION_MAX;
    let erosionLimit = RuleConfig.DEFAULT_EROSION_CRISIS_LIMIT;
    let attributeCap = RuleConfig.DEFAULT_ATTRIBUTE_CAP;

    if (this.ruleConfig !== null) {
      sanityMax = this.ruleConfig.sanityMax;
      sanityStart = this.ruleConfig.sanityStart;
      sanityThreshold = this.ruleConfig.sanityCrisisThreshold;
      erosionMax = this.ruleConfig.erosionMax;
      erosionLimit = this.ruleConfig.erosionCrisisLimit;
      attributeCap = this.ruleConfig.attributeTrainingCap;
    }

    this.player = new PlayerState(
      {},
      0,
      sanityMax,
      sanityStart,
      sanityThreshold,
      erosionMax,
      erosionLimit,
      attributeCap,
    );
    if (this.ruleConfig !== null) {
      this.actionBudget = this.ruleConfig.actionBudgetPerMonth;
    }
    this.exposure.beginMonth(this.month);
  }

  erosionView(): Record<string, unknown> {
    if (!this.player) return {};
    return {
      level: this.player.erosion(),
      max_level: this.player.erosionMax(),
      choices_triggered: this.player.erosionCrisisCount(),
    };
  }

  addClues(delta: number): number {
    this.clueCount = maxi(0, this.clueCount + delta);
    if (delta > 0) {
      this.clueTotalEarned += delta;
    }
    return this.clueCount;
  }

  addFalseClue(): number {
    this.falseClueCount += 1;
    return this.falseClueCount;
  }

  spendActionBudget(amount: number): number {
    this.actionBudget = maxi(0, this.actionBudget - maxi(0, amount));
    return this.actionBudget;
  }

  recordCardUse(cardId: string): number {
    const used = toInt(this.cardUseCountsThisMonth[cardId], 0) + 1;
    this.cardUseCountsThisMonth[cardId] = used;
    return used;
  }

  markDarkInserted(factionId = ""): number {
    this.darkInsertsThisMonth += 1;
    this.darkInsertsTotal += 1;
    this.monthsWithoutDark = 0;
    if (factionId.length > 0) {
      this.darkInsertsByFaction[factionId] =
        toInt(this.darkInsertsByFaction[factionId], 0) + 1;
    }
    return this.darkInsertsThisMonth;
  }

  allocateInstanceId(): string {
    const serialStr = String(this._nextInstanceSerial).padStart(4, "0");
    this._nextInstanceSerial += 1;
    return `inst.${serialStr}`;
  }

  addInstance(instance: CardInstance | null): void {
    if (instance === null || instance.instanceId.length === 0) return;
    this.instances[instance.instanceId] = instance;
  }

  getInstance(instanceId: string): CardInstance | null {
    return this.instances[instanceId] ?? null;
  }

  hasInstance(instanceId: string): boolean {
    return instanceId in this.instances;
  }

  getAllInstances(): CardInstance[] {
    return Object.values(this.instances);
  }

  isInHand(instanceId: string): boolean {
    return this.hand.includes(instanceId);
  }

  addToHand(instanceId: string): void {
    if (instanceId.length === 0 || this.hand.includes(instanceId)) return;
    this.hand.push(instanceId);
  }

  removeFromHand(instanceId: string): boolean {
    const index = this.hand.indexOf(instanceId);
    if (index < 0) return false;
    this.hand.splice(index, 1);
    return true;
  }

  addToDiscard(instanceId: string): void {
    if (instanceId.length === 0 || this.actionDiscardPile.includes(instanceId)) return;
    this.actionDiscardPile.push(instanceId);
  }

  removeFromDrawPile(instanceId: string): boolean {
    const index = this.actionDrawPile.indexOf(instanceId);
    if (index < 0) return false;
    this.actionDrawPile.splice(index, 1);
    return true;
  }

  removeFromDiscardPile(instanceId: string): boolean {
    const index = this.actionDiscardPile.indexOf(instanceId);
    if (index < 0) return false;
    this.actionDiscardPile.splice(index, 1);
    return true;
  }

  getHandInstances(): CardInstance[] {
    const result: CardInstance[] = [];
    for (const instanceId of this.hand) {
      const instance = this.getInstance(instanceId);
      if (instance !== null) result.push(instance);
    }
    return result;
  }

  getInstancesInZone(zone: string): CardInstance[] {
    return this.getAllInstances().filter((instance) => instance.zone === zone);
  }

  ensureTarget(targetId: string): TargetState {
    const existing = this.targets[targetId];
    if (existing) return existing;
    const state = TargetState.create(targetId);
    this.targets[targetId] = state;
    return state;
  }

  getTargetState(targetId: string): TargetState | null {
    return this.targets[targetId] ?? null;
  }

  getTargetStates(): TargetState[] {
    return Object.values(this.targets);
  }

  ensureFactionDeck(factionId: string): FactionDeckState {
    const existing = this.factionDecks[factionId];
    if (existing) return existing;
    const state = new FactionDeckState();
    state.factionId = factionId;
    if (this.ruleConfig !== null) {
      state.condition.configureLimits(
        this.ruleConfig.factionPowerStart,
        this.ruleConfig.factionPowerMax,
        true,
      );
    }
    this.factionDecks[factionId] = state;
    return state;
  }

  getFactionDeck(factionId: string): FactionDeckState | null {
    return this.factionDecks[factionId] ?? null;
  }

  getFactionDecks(): FactionDeckState[] {
    return Object.values(this.factionDecks);
  }

  advanceRevision(): number {
    this.revision += 1;
    return this.revision;
  }

  setPhase(value: string): void {
    this.phase = value;
  }

  recordEvent(kind: string, payload: Record<string, unknown> = {}): Record<string, unknown> {
    if (!this.eventLog) {
      this.eventLog = new EventLog();
    }
    return this.eventLog.append(kind, payload);
  }

  setInitialAttributes(value: Record<string, unknown>): void {
    if (!this.player) {
      this.player = new PlayerState(value);
      return;
    }
    this.player.setAttributes(value);
  }

  registerDarkDetonation(eventData: Record<string, unknown>): boolean {
    const eventId = String(eventData.event_id ?? "");
    if (eventId.length === 0) return false;
    for (const existing of this.pendingDarkDetonations) {
      if (String(existing.event_id ?? "") === eventId) return false;
    }
    const saved = deepClone(eventData);
    saved.event_type = "dark_card_drawn";
    saved.consumed = false;
    this.pendingDarkDetonations.push(saved);
    return true;
  }

  consumeDarkDetonation(eventId: string): {
    ok: boolean;
    changed: boolean;
    event: Record<string, unknown>;
  } {
    for (const eventData of this.pendingDarkDetonations) {
      if (String(eventData.event_id ?? "") !== eventId) continue;
      if (eventData.consumed ?? false) {
        return { ok: true, changed: false, event: {} };
      }
      eventData.consumed = true;
      return { ok: true, changed: true, event: deepClone(eventData) };
    }
    return { ok: false, changed: false, event: {} };
  }

  consumePendingEffect(effectId: string): {
    ok: boolean;
    changed: boolean;
    effect: Record<string, unknown>;
  } {
    for (const effectData of this.pendingEffects) {
      if (String(effectData.id ?? "") !== effectId) continue;
      if (effectData.consumed ?? false) {
        return { ok: true, changed: false, effect: {} };
      }
      effectData.consumed = true;
      return { ok: true, changed: true, effect: deepClone(effectData) };
    }
    return { ok: false, changed: false, effect: {} };
  }

  getFlag(key: string, defaultValue: unknown = null): unknown {
    return this.flow.value(key, defaultValue);
  }

  setFlag(key: string, value: unknown): void {
    this.flow.setValue(key, value);
  }

  getRngStream(streamName: string): RngStream | null {
    return this.rngStreams[streamName] ?? null;
  }

  resetMonthCounters(): void {
    if (this.ruleConfig !== null) {
      this.actionBudget = this.ruleConfig.actionBudgetPerMonth;
    }
    if (this.darkInsertsThisMonth > 0) {
      this.monthsWithoutDark = 0;
    } else {
      this.monthsWithoutDark += 1;
    }
    this.darkInsertsThisMonth = 0;
    this.cardUseCountsThisMonth = {};
    this.exposure.beginMonth(this.month);
  }

  snapshotForPreflight(): RunState {
    const copy = new RunState(this.ruleConfig, this.month, this.rootSeed);
    copy.phase = this.phase;
    copy.worldStage = this.worldStage;
    copy.lineageId = this.lineageId;
    copy.revision = this.revision;
    copy.hand = [...this.hand];
    copy.darkVault = [...this.darkVault];
    copy.actionDrawPile = [...this.actionDrawPile];
    copy.actionDiscardPile = [...this.actionDiscardPile];
    copy.actionBudget = this.actionBudget;
    copy.player = this.player.copyForPreflight();
    copy.vision = this.vision ? this.vision.copyForPreflight() : new VisionState();
    copy.clueCount = this.clueCount;
    copy.falseClueCount = this.falseClueCount;
    copy.contactGrants = this.contactGrants;
    copy.rumorCount = this.rumorCount;
    copy.lastFactionIntel = deepClone(this.lastFactionIntel);
    copy._nextInstanceSerial = this._nextInstanceSerial;
    copy.cardUseCountsThisMonth = deepClone(this.cardUseCountsThisMonth);
    copy.flags = deepClone(this.flags);
    copy.flow.rebind(copy.flags);
    copy.exposure = this.exposure ? this.exposure.copyForPreflight() : new ExposureLedger(1.0);
    copy.economy = this.economy ? this.economy.copyForPreflight() : new EconomyState();
    copy.ranks = this.ranks ? this.ranks.copyForPreflight() : new RankState();
    copy.endgame = this.endgame ? this.endgame.copyForPreflight() : new EndgameState();
    copy.persons = this.persons ? this.persons.copyForPreflight() : new PersonState();
    copy.items = this.items ? this.items.copyForPreflight() : new ItemState();
    copy.industry = this.industry ? this.industry.copyForPreflight() : new IndustryState();
    copy.darkInsertsTotal = this.darkInsertsTotal;
    copy.darkInsertsByFaction = deepClone(this.darkInsertsByFaction);
    copy.monthsWithoutDark = this.monthsWithoutDark;
    copy.pendingDarkDetonations = deepClone(this.pendingDarkDetonations);
    copy.pendingEffects = deepClone(this.pendingEffects);
    for (const instance of this.getAllInstances()) {
      copy.addInstance(instance.copyForPreflight());
    }
    for (const factionState of this.getFactionDecks()) {
      copy.factionDecks[factionState.factionId] = factionState.copyForPreflight();
    }
    for (const [streamName, sourceRng] of Object.entries(this.rngStreams)) {
      copy.rngStreams[streamName] = new RngStream(
        this.rootSeed,
        streamName,
        sourceRng.toDictionary(),
      );
    }
    return copy;
  }

  static unregisteredPreflightFields(): string[] {
    const known = new Set<string>([
      ...RunState.PREFLIGHT_COPIED_FIELDS,
      ...RunState.PREFLIGHT_EXCLUDED_FIELDS,
    ]);
    const missing: string[] = [];
    for (const key of Object.keys(new RunState().toDictionary())) {
      if (!known.has(key)) missing.push(key);
    }
    return missing;
  }

  markRunEnded(endingId: string): void {
    if (!this.endgame) {
      this.endgame = new EndgameState();
    }
    this.endgame.conclude(endingId);
    this.flags[FlowState.KEY_RUN_ENDED] = true;
    this.flags[FlowState.KEY_ENDING] = endingId;
  }

  collectEvidence(
    evidenceId: string,
    source: string,
    details: Record<string, unknown> = {},
  ): boolean {
    if (!this.endgame || evidenceId.length === 0) return false;
    if (!this.endgame.addEvidence(evidenceId)) return false;
    const payload: Record<string, unknown> = {
      ...deepClone(details),
      evidence_id: evidenceId,
      source,
      total: this.endgame.evidenceIds().length,
    };
    this.recordEvent("evidence_collected", payload);
    return true;
  }

  noteErosionEvidence(): boolean {
    if (!this.player) return false;
    const level = this.player.erosion();
    if (level <= 0) return false;
    return this.collectEvidence(`erosion_question:${level}`, "erosion_question", {
      erosion: level,
      month: this.month,
    });
  }

  reconcileEndgameState(): void {
    if (!this.endgame) {
      this.endgame = new EndgameState();
    }
    if (this.endgame.isRunEnded()) {
      this.flags[FlowState.KEY_RUN_ENDED] = true;
      this.flags[FlowState.KEY_ENDING] = this.endgame.endingId();
      return;
    }
    if (this.flags[FlowState.KEY_RUN_ENDED] ?? false) {
      this.endgame.conclude(String(this.flags[FlowState.KEY_ENDING] ?? ""));
    }
  }

  isRunEnded(): boolean {
    if (this.endgame && this.endgame.isRunEnded()) return true;
    return Boolean(this.flags[FlowState.KEY_RUN_ENDED] ?? false);
  }

  endingId(): string {
    if (this.endgame && this.endgame.endingId().length > 0) {
      return this.endgame.endingId();
    }
    return String(this.flags[FlowState.KEY_ENDING] ?? "");
  }

  toDictionary(): Record<string, unknown> {
    const serializedStreams: Record<string, unknown> = {};
    for (const [streamName, stream] of Object.entries(this.rngStreams)) {
      serializedStreams[streamName] = stream.toDictionary();
    }
    return {
      month: this.month,
      phase: this.phase,
      world_stage: this.worldStage,
      lineage_id: this.lineageId,
      revision: this.revision,
      hand: [...this.hand],
      dark_vault: [...this.darkVault],
      action_draw_pile: [...this.actionDrawPile],
      action_discard_pile: [...this.actionDiscardPile],
      action_budget: this.actionBudget,
      money: this.money,
      attributes: deepClone(this.attributes),
      sanity: this.sanity,
      player: this.player ? this.player.toDictionary() : {},
      vision: this.vision ? this.vision.toDictionary() : {},
      clue_count: this.clueCount,
      clue_total_earned: this.clueTotalEarned,
      suppress_counts: { ...this.suppressCounts },
      false_clue_count: this.falseClueCount,
      contact_grants: this.contactGrants,
      rumor_count: this.rumorCount,
      last_faction_intel: deepClone(this.lastFactionIntel),
      resolution_history: deepClone(this.resolutionHistory),
      root_seed: this.rootSeed,
      rng_streams: serializedStreams,
      dark_inserts_this_month: this.darkInsertsThisMonth,
      dark_inserts_total: this.darkInsertsTotal,
      dark_inserts_by_faction: deepClone(this.darkInsertsByFaction),
      months_without_dark: this.monthsWithoutDark,
      card_use_counts_this_month: deepClone(this.cardUseCountsThisMonth),
      flags: deepClone(this.flags),
      pending_dark_detonations: deepClone(this.pendingDarkDetonations),
      pending_effects: deepClone(this.pendingEffects),
      erosion: deepClone(this.erosion),
      exposure: this.exposure ? this.exposure.toDictionary() : {},
      economy: this.economy ? this.economy.toDictionary() : {},
      ranks: this.ranks ? this.ranks.toDictionary() : {},
      endgame: this.endgame ? this.endgame.toDictionary() : {},
      persons: this.persons ? this.persons.toDictionary() : {},
      items: this.items ? this.items.toDictionary() : {},
      industry: this.industry ? this.industry.toDictionary() : {},
      event_log: this.eventLog ? this.eventLog.toDictionary() : {},
      instances: this._instancesToDictionary(),
      _next_instance_serial: this._nextInstanceSerial,
      targets: this._targetsToDictionary(),
      faction_decks: this._factionDecksToDictionary(),
    };
  }

  static fromDictionary(
    data: Record<string, unknown>,
    ruleConfig: RuleConfig | null = null,
  ): RunState {
    const hasRng = isPlainObject(data.rng_streams);
    const migrationSeed = hasRng ? toInt(data.root_seed, 1) : 1;
    const state = new RunState(ruleConfig, toInt(data.month, 1), migrationSeed);
    state.rootSeed = toInt(data.root_seed, state.rootSeed);
    state.phase = String(data.phase ?? RunState.PHASE_MONTH_START);
    state.worldStage = String(data.world_stage ?? StageService.EARLY);
    state.lineageId = String(data.lineage_id ?? "");
    state.revision = toInt(data.revision, 0);
    state.actionBudget = toInt(data.action_budget, state.actionBudget);

    const attributeCap =
      ruleConfig !== null ? ruleConfig.attributeTrainingCap : RuleConfig.DEFAULT_ATTRIBUTE_CAP;
    if (isPlainObject(data.player)) {
      state.player = PlayerState.fromDictionary(data.player, attributeCap);
    } else {
      state.player = PlayerState.fromDictionary(data, attributeCap);
    }
    if (isPlainObject(data.vision)) {
      state.vision = VisionState.fromDictionary(data.vision);
    }
    state.hand = toStringArray(data.hand);
    state.darkVault = toStringArray(data.dark_vault);
    state.actionDrawPile = toStringArray(data.action_draw_pile);
    state.actionDiscardPile = toStringArray(data.action_discard_pile);

    const rawInstances = asDict(data.instances);
    for (const rawInstance of Object.values(rawInstances)) {
      if (isPlainObject(rawInstance)) {
        const instance = CardInstance.fromDictionary(rawInstance);
        if (instance.instanceId.length > 0) {
          state.instances[instance.instanceId] = instance;
        }
      }
    }
    state._nextInstanceSerial = toInt(data._next_instance_serial, state._nextInstanceSerial);

    const rawTargets = asDict(data.targets);
    for (const rawTarget of Object.values(rawTargets)) {
      if (isPlainObject(rawTarget)) {
        const target = TargetState.fromDictionary(rawTarget);
        state.targets[target.targetId] = target;
      }
    }

    const rawFactionDecks = asDict(data.faction_decks);
    for (const rawDeck of Object.values(rawFactionDecks)) {
      if (isPlainObject(rawDeck)) {
        const deck = FactionDeckState.fromDictionary(rawDeck);
        state.factionDecks[deck.factionId] = deck;
      }
    }

    const rawRanks = asDict(data.ranks);
    if (Object.keys(rawRanks).length > 0) state.ranks = RankState.fromDictionary(rawRanks);

    const rawEndgame = asDict(data.endgame);
    if (Object.keys(rawEndgame).length > 0) state.endgame = EndgameState.fromDictionary(rawEndgame);

    const rawEconomy = asDict(data.economy);
    if (Object.keys(rawEconomy).length > 0) state.economy = EconomyState.fromDictionary(rawEconomy);

    if (isPlainObject(data.persons)) state.persons = PersonState.fromDictionary(data.persons);
    if (isPlainObject(data.items)) state.items = ItemState.fromDictionary(data.items);
    if (isPlainObject(data.industry)) state.industry = IndustryState.fromDictionary(data.industry);

    const rawExposure = asDict(data.exposure);
    if (Object.keys(rawExposure).length > 0) {
      state.exposure = ExposureLedger.fromDictionary(rawExposure);
    }

    state.clueCount = toInt(data.clue_count, 0);
    state.clueTotalEarned = toInt(data.clue_total_earned, state.clueCount);
    state.suppressCounts = { ...asDict(data.suppress_counts) } as Record<string, number>;
    state.falseClueCount = toInt(data.false_clue_count, 0);
    state.contactGrants = toInt(data.contact_grants, 0);
    state.rumorCount = toInt(data.rumor_count, 0);
    state.lastFactionIntel = deepClone(asDict(data.last_faction_intel));
    state.darkInsertsThisMonth = toInt(data.dark_inserts_this_month, 0);
    state.darkInsertsTotal = toInt(data.dark_inserts_total, 0);
    const rawDarkByFaction = asDict(data.dark_inserts_by_faction);
    for (const [k, v] of Object.entries(rawDarkByFaction)) {
      state.darkInsertsByFaction[k] = toInt(v, 0);
    }
    state.monthsWithoutDark = toInt(data.months_without_dark, 0);
    const rawUseCounts = asDict(data.card_use_counts_this_month);
    for (const [k, v] of Object.entries(rawUseCounts)) {
      state.cardUseCountsThisMonth[k] = toInt(v, 0);
    }
    state.flags = deepClone(asDict(data.flags));
    state.flow.rebind(state.flags);
    if (isPlainObject(data.event_log)) {
      state.eventLog = EventLog.fromDictionary(data.event_log);
    }
    if (Array.isArray(data.pending_dark_detonations)) {
      for (const rawEvent of data.pending_dark_detonations) {
        if (isPlainObject(rawEvent)) {
          state.pendingDarkDetonations.push(deepClone(rawEvent));
        }
      }
    }
    if (Array.isArray(data.pending_effects)) {
      for (const rawEffect of data.pending_effects) {
        if (isPlainObject(rawEffect)) {
          state.pendingEffects.push(deepClone(rawEffect));
        }
      }
    }
    state.resolutionHistory = [];
    if (Array.isArray(data.resolution_history)) {
      for (const item of data.resolution_history) {
        if (isPlainObject(item)) {
          state.resolutionHistory.push(deepClone(item));
        }
      }
    }

    if (hasRng) {
      const streamData = asDict(data.rng_streams);
      for (const streamName of RUN_RNG_STREAMS) {
        state.rngStreams[streamName] = new RngStream(
          state.rootSeed,
          streamName,
          asDict(streamData[streamName]),
        );
      }
      for (const streamName of Object.keys(streamData)) {
        if (streamName in state.rngStreams) continue;
        state.rngStreams[streamName] = new RngStream(
          state.rootSeed,
          streamName,
          asDict(streamData[streamName]),
        );
      }
    } else {
      state.recordEvent("rng_state_migrated", {
        root_seed: migrationSeed,
        reason: "legacy_save_missing_rng_streams",
      });
    }
    state.reconcileEndgameState();
    return state;
  }

  private _instancesToDictionary(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const instance of this.getAllInstances()) {
      result[instance.instanceId] = instance.toDictionary();
    }
    return result;
  }

  private _targetsToDictionary(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const state of this.getTargetStates()) {
      result[state.targetId] = state.toDictionary();
    }
    return result;
  }

  private _factionDecksToDictionary(): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const state of this.getFactionDecks()) {
      result[state.factionId] = state.toDictionary(true);
    }
    return result;
  }

  restoreFrom(source: RunState | null): void {
    if (source === null) return;
    this.ruleConfig = source.ruleConfig;
    this.rootSeed = source.rootSeed;
    this.month = source.month;
    this.phase = source.phase;
    this.worldStage = source.worldStage;
    this.lineageId = source.lineageId;
    this.revision = source.revision;
    this.actionBudget = source.actionBudget;
    this.player = source.player ? source.player.copyForPreflight() : new PlayerState();
    this.vision = source.vision ? source.vision.copyForPreflight() : new VisionState();
    this.hand = [...source.hand];
    this.actionDrawPile = [...source.actionDrawPile];
    this.actionDiscardPile = [...source.actionDiscardPile];

    this.instances = {};
    for (const instance of source.getAllInstances()) {
      this.instances[instance.instanceId] = instance.copyForPreflight();
    }
    this._nextInstanceSerial = source._nextInstanceSerial;

    this.targets = {};
    for (const target of source.getTargetStates()) {
      this.targets[target.targetId] = target.copyForPreflight();
    }

    this.factionDecks = {};
    for (const deck of source.getFactionDecks()) {
      this.factionDecks[deck.factionId] = deck.copyForPreflight();
    }

    this.exposure = source.exposure ? source.exposure.copyForPreflight() : new ExposureLedger();
    this.economy = source.economy ? source.economy.copyForPreflight() : new EconomyState();
    this.ranks = source.ranks ? source.ranks.copyForPreflight() : new RankState();
    this.endgame = source.endgame ? source.endgame.copyForPreflight() : new EndgameState();
    this.persons = source.persons ? source.persons.copyForPreflight() : new PersonState();
    this.items = source.items ? source.items.copyForPreflight() : new ItemState();
    this.industry = source.industry ? source.industry.copyForPreflight() : new IndustryState();
    this.clueCount = source.clueCount;
    this.falseClueCount = source.falseClueCount;
    this.contactGrants = source.contactGrants;
    this.rumorCount = source.rumorCount;
    this.lastFactionIntel = deepClone(source.lastFactionIntel);
    this.darkInsertsThisMonth = source.darkInsertsThisMonth;
    this.darkInsertsTotal = source.darkInsertsTotal;
    this.darkInsertsByFaction = deepClone(source.darkInsertsByFaction);
    this.monthsWithoutDark = source.monthsWithoutDark;
    this.cardUseCountsThisMonth = deepClone(source.cardUseCountsThisMonth);
    this.flags = deepClone(source.flags);
    this.flow.rebind(this.flags);
    this.eventLog = source.eventLog
      ? EventLog.fromDictionary(source.eventLog.toDictionary())
      : new EventLog();
    this.pendingDarkDetonations = deepClone(source.pendingDarkDetonations);
    this.pendingEffects = deepClone(source.pendingEffects);
    this.resolutionHistory = deepClone(source.resolutionHistory);
    this.rngStreams = {};
    for (const [streamName, stream] of Object.entries(source.rngStreams)) {
      this.rngStreams[streamName] = new RngStream(
        source.rootSeed,
        streamName,
        stream.toDictionary(),
      );
    }
  }
}
