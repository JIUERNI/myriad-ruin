// Source: Myriad_Ruin/src/cards/rules/faction/faction_deck_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import type { FactionDeckDefinition } from "../../content/faction_deck_definition";
import { RuleConfig } from "../../content/rule_config";
import { clampi, deepClone, floori, maxi, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { FactionDeckEntry } from "../../state/faction_deck_entry";
import type { FactionDeckState } from "../../state/faction_deck_state";
import { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";

export class FactionDeckService {
  static readonly SHELL_HANDLER_ID = "dark_shell";
  static readonly SHELL_MAX_PER_FACTION = 2;

  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _nextEntrySerial = 1;
  private _knownEntryIds: Set<string> = new Set();

  constructor(contentDb: ContentDB | null, runState: RunState | null) {
    this._contentDb = contentDb;
    this._runState = runState;
  }

  initializeDecks(): number {
    if (this._contentDb === null || this._runState === null) return 0;
    let initialized = 0;
    for (const definition of this._contentDb.getFactionDeckDefinitions()) {
      const state = this._runState.ensureFactionDeck(definition.factionId);
      if (state.initialized) continue;
      state.setQueue(this._buildNativeQueue(definition));
      state.clearDiscardPile();
      state.clearFaceUp();
      state.clearInternalMonthEntry();
      state.setLastBatchMonth(-1);
      state.clearPlayed();
      state.markInitialized();
      initialized += 1;
    }
    return initialized;
  }

  peekNext(factionId: string): FactionDeckEntry | null {
    if (this._runState === null) return null;
    const state = this._runState.getFactionDeck(factionId);
    if (state === null || state.queue.length === 0) return null;
    return state.queue[0]!.copyEntry();
  }

  drawNext(factionId: string): FactionDeckEntry | null {
    if (this._runState === null) return null;
    const state = this._runState.getFactionDeck(factionId);
    if (state === null || state.collapsed) return null;
    const definition =
      this._contentDb !== null ? this._contentDb.getFactionDeckDefinition(factionId) : null;
    if (definition !== null && definition.schemaVersion === 2) {
      return null;
    }
    if (state.queue.length === 0 && definition !== null && definition.refillOnEmpty) {
      this.refill(factionId);
    }
    if (state.queue.length === 0) return null;
    if (state.faceUp !== null) {
      state.faceUp.state = FactionDeckEntry.STATE_PLAYED;
      this._appendPlayedSnapshot(state, state.faceUp);
    }
    const entry = state.popQueueFront();
    if (entry === null) return null;
    entry.state = FactionDeckEntry.STATE_FACE_UP;
    entry.revealed = true;
    state.setFaceUp(entry);
    this._runState.recordEvent("faction_card_played", {
      faction_id: factionId,
      entry_id: entry.entryId,
      card_id: entry.cardId,
      source: entry.source,
      month: this._runState.month,
      revision: this._runState.revision,
      queue_count: state.queue.length,
      played_count: state.played.length,
    });
    return entry;
  }

  drawMonthBatch(factionId: string): Record<string, unknown> {
    const state = this._runState !== null ? this._runState.getFactionDeck(factionId) : null;
    if (state === null) return { ok: false, code: CardErrorCodes.TARGET_NOT_FOUND };
    if (state.collapsed) return { ok: false, code: CardErrorCodes.FACTION_DECK_COLLAPSED };
    if (state.lastBatchMonth === this._runState!.month) {
      return { ok: false, code: CardErrorCodes.FACTION_BATCH_ALREADY_DRAWN };
    }
    const definition =
      this._contentDb !== null ? this._contentDb.getFactionDeckDefinition(factionId) : null;
    const rules = this._ruleConfig();
    const drawCount =
      definition !== null && definition.schemaVersion === 2
        ? definition.drawPerMonth
        : rules.factionDeckDrawPerMonth;
    if (drawCount <= 0) {
      return { ok: false, code: CardErrorCodes.FACTION_DECK_EMPTY, no_op: true };
    }

    const liveEntryIds: Set<string> = new Set();
    for (const liveEntry of [...state.queue, ...state.discardPile]) {
      if (
        liveEntry === null ||
        liveEntry.entryId.length === 0 ||
        liveEntryIds.has(liveEntry.entryId)
      ) {
        return { ok: false, code: CardErrorCodes.FACTION_DECK_ENTRY_INVALID };
      }
      liveEntryIds.add(liveEntry.entryId);
    }

    const needsWash = state.queue.length <= drawCount;
    const washCandidates: FactionDeckEntry[] = needsWash
      ? [...state.queue, ...state.discardPile]
      : state.queue.slice(0, drawCount);

    const seenDarkEntryIds: Set<string> = new Set();
    const seenDarkInstanceIds: Set<string> = new Set();
    for (const candidate of washCandidates) {
      if (candidate === null || candidate.source !== FactionDeckEntry.SOURCE_DARK) continue;
      if (
        !this._isDarkLifecycleEntryValid(state, candidate) ||
        seenDarkEntryIds.has(candidate.entryId) ||
        seenDarkInstanceIds.has(candidate.instanceId)
      ) {
        return { ok: false, code: CardErrorCodes.FACTION_DARK_LIFECYCLE_INVALID };
      }
      seenDarkEntryIds.add(candidate.entryId);
      seenDarkInstanceIds.add(candidate.instanceId);
    }

    if (state.queue.length + state.discardPile.length < drawCount) {
      return { ok: false, code: CardErrorCodes.FACTION_DECK_EMPTY, no_op: true };
    }
    if (needsWash) {
      const washResult = this._washBack(state);
      if (!(washResult.ok ?? false)) return washResult;
    }
    if (state.queue.length < drawCount) {
      return { ok: false, code: CardErrorCodes.FACTION_DECK_EMPTY, no_op: true };
    }

    const drawnEntries: FactionDeckEntry[] = [];
    for (let i = 0; i < drawCount; i++) {
      const liveEntry = state.popQueueFront();
      if (liveEntry === null) {
        return { ok: false, code: CardErrorCodes.FACTION_DECK_EMPTY, no_op: true };
      }
      drawnEntries.push(liveEntry);
    }

    let publicLiveEntry: FactionDeckEntry | null = null;
    let internalLiveEntry: FactionDeckEntry | null = null;
    for (const drawnEntry of drawnEntries) {
      if (drawnEntry.source === FactionDeckEntry.SOURCE_DARK) continue;
      if (publicLiveEntry === null) {
        publicLiveEntry = drawnEntry;
      } else if (internalLiveEntry === null) {
        internalLiveEntry = drawnEntry;
      }
    }

    const darkEvents: Record<string, unknown>[] = [];
    for (const drawnEntry of drawnEntries) {
      if (drawnEntry.source === FactionDeckEntry.SOURCE_DARK) {
        darkEvents.push(this._detonateDarkEntry(state, drawnEntry));
        continue;
      }
      drawnEntry.state = FactionDeckEntry.STATE_PLAYED;
      drawnEntry.revealed = drawnEntry === publicLiveEntry;
      if (drawnEntry === publicLiveEntry) {
        this._appendPlayedSnapshot(state, drawnEntry);
      }
      state.appendDiscardEntry(drawnEntry);
    }

    let publicEntry: FactionDeckEntry | null = null;
    if (publicLiveEntry !== null) {
      publicEntry = publicLiveEntry.copyEntry();
      publicEntry.state = FactionDeckEntry.STATE_FACE_UP;
      publicEntry.revealed = true;
    }
    let internalEntry: FactionDeckEntry | null = null;
    if (internalLiveEntry !== null) {
      internalEntry = internalLiveEntry.copyEntry();
      internalEntry.state = FactionDeckEntry.STATE_PLAYED;
      internalEntry.revealed = false;
    }
    state.setFaceUp(publicEntry);
    state.setInternalMonthEntry(internalEntry);
    state.setLastBatchMonth(this._runState!.month);

    for (const darkEvent of darkEvents) {
      this._runState!.registerDarkDetonation(darkEvent);
    }

    if (publicEntry !== null) {
      this._runState!.recordEvent("faction_card_played", {
        faction_id: factionId,
        entry_id: publicEntry.entryId,
        card_id: publicEntry.cardId,
        source: publicEntry.source,
        month: this._runState!.month,
        revision: this._runState!.revision,
        queue_count: state.queue.length,
        played_count: state.played.length,
      });
    }

    return {
      ok: true,
      public_entry: publicEntry,
      internal_entry: internalEntry,
      washed: needsWash,
      drawn_count: drawCount,
    };
  }

  consumeDarkDetonation(eventId: string): {
    ok: boolean;
    changed: boolean;
    event: Record<string, unknown>;
  } {
    if (this._runState === null) return { ok: false, changed: false, event: {} };
    return this._runState.consumeDarkDetonation(eventId);
  }

  private _isDarkLifecycleEntryValid(state: FactionDeckState, entry: FactionDeckEntry): boolean {
    if (
      state === null ||
      entry === null ||
      entry.entryId.length === 0 ||
      entry.instanceId.length === 0
    ) {
      return false;
    }
    const eventId = `dark_detonation/${entry.entryId}`;
    for (const eventData of this._runState!.pendingDarkDetonations) {
      if (String(eventData.event_id ?? "") === eventId) return false;
    }
    const instance = this._runState!.getInstance(entry.instanceId);
    return (
      instance !== null &&
      instance.zone === CardInstance.ZONE_FACTION_DECK &&
      instance.state === CardInstance.STATE_PLACED &&
      instance.placementTargetId === `target.faction_deck.${state.factionId}`
    );
  }

  private _detonateDarkEntry(
    state: FactionDeckState,
    entry: FactionDeckEntry,
  ): Record<string, unknown> {
    entry.state = FactionDeckEntry.STATE_DESTROYED;
    entry.revealed = false;
    const instance = this._runState!.getInstance(entry.instanceId)!;
    instance.zone = CardInstance.ZONE_DESTROYED;
    instance.state = CardInstance.STATE_DESTROYED;
    instance.placementTargetId = "";
    return {
      event_id: `dark_detonation/${entry.entryId}`,
      faction_id: state.factionId,
      entry_id: entry.entryId,
      card_id: entry.cardId,
      instance_id: entry.instanceId,
      inserted_by: entry.insertedBy,
      inserted_month: entry.insertedMonth,
      inserted_position: entry.insertedPosition,
      inserted_band: entry.insertedBand,
      drawn_month: this._runState!.month,
      instance_owner_id: instance.ownerId,
      instance_source: instance.source,
    };
  }

  private _washBack(state: FactionDeckState): Record<string, unknown> {
    let combined: FactionDeckEntry[] = [...state.queue, ...state.discardPile];
    const retained: FactionDeckEntry[] = [];
    for (const entry of combined) {
      if (entry === null) continue;
      if (
        entry.source === FactionDeckEntry.SOURCE_FACTION &&
        entry.deckRole === "special" &&
        state.permanentlyRemovedSpecialEntryIds.includes(entry.entryId)
      ) {
        continue;
      }
      retained.push(entry);
    }
    combined = retained;

    const emptyIndices: number[] = [];
    for (const upgradeCardId of state.upgradeSpecialPool) {
      let emptyIndex = -1;
      for (let index = 0; index < combined.length; index++) {
        const candidate = combined[index]!;
        if (
          candidate.source === FactionDeckEntry.SOURCE_FACTION &&
          candidate.deckRole === "empty" &&
          !emptyIndices.includes(index)
        ) {
          emptyIndex = index;
          break;
        }
      }
      if (emptyIndex < 0) {
        return {
          ok: false,
          code: CardErrorCodes.FACTION_UPGRADE_WASH_UNSUPPORTED,
          details: { faction_id: state.factionId, upgrade_card_id: upgradeCardId },
        };
      }
      emptyIndices.push(emptyIndex);
    }

    const pool = state.upgradeSpecialPool;
    for (let upgradeIndex = 0; upgradeIndex < pool.length; upgradeIndex++) {
      const replacedIndex = emptyIndices[upgradeIndex]!;
      const replacement = this._createNativeEntry(state.factionId, pool[upgradeIndex]!, "special");
      combined[replacedIndex] = replacement;
    }

    for (const entry of combined) {
      entry.state = FactionDeckEntry.STATE_QUEUED;
      entry.revealed = false;
    }

    const rng = this._runState!.getRngStream("faction_deck");
    if (rng !== null) {
      for (let index = combined.length - 1; index > 0; index--) {
        const swapIndex = rng.randiRange(0, index);
        const temp = combined[index]!;
        combined[index] = combined[swapIndex]!;
        combined[swapIndex] = temp;
      }
    }

    state.setQueue(combined);
    state.clearDiscardPile();
    state.clearUpgradeSpecialPool();
    return { ok: true };
  }

  applyPollution(
    factionId: string,
    amount: number,
    applyUpgrades = true,
    allowCollapsed = false,
  ): Record<string, unknown> {
    if (this._runState === null) return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED };
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) return { ok: false, code: CardErrorCodes.TARGET_NOT_FOUND };
    if (state.collapsed) {
      if (allowCollapsed) {
        return { ok: true, changed: false, pollution: state.pollution, collapsed: true };
      }
      return { ok: false, code: CardErrorCodes.FACTION_DECK_COLLAPSED };
    }
    const rules = this._ruleConfig();
    const collapseThreshold = rules.pollutionCollapseThreshold;
    const upgradeThresholds = rules.factionUpgradeThresholds;
    const nextPollution = clampi(state.pollution + amount, 0, collapseThreshold);
    if (nextPollution === state.pollution) {
      return {
        ok: true,
        changed: false,
        pollution: state.pollution,
        upgrade_level: state.upgradeLevel,
      };
    }

    const definition =
      this._contentDb !== null ? this._contentDb.getFactionDeckDefinition(factionId) : null;
    const newlyUnlocked: string[] = [];
    let nextLevel = state.upgradeLevel + 1;
    if (amount > 0 && applyUpgrades && nextPollution < collapseThreshold) {
      while (
        nextLevel <= upgradeThresholds.length &&
        nextPollution >= (upgradeThresholds[nextLevel - 1] ?? 0)
      ) {
        if (definition === null || definition.schemaVersion !== 2) {
          return {
            ok: false,
            code: CardErrorCodes.FACTION_UPGRADE_UNSUPPORTED,
            details: { faction_id: factionId, required_level: nextLevel },
          };
        }
        if (definition.upgradeSpecialPool.length < nextLevel) {
          return {
            ok: false,
            code: CardErrorCodes.FACTION_UPGRADE_CONTENT_PENDING,
            details: { faction_id: factionId, required_level: nextLevel },
          };
        }
        const upgradeCardId = definition.upgradeSpecialPool[nextLevel - 1]!;
        const upgradeCard =
          this._contentDb !== null ? this._contentDb.getCard(upgradeCardId) : null;
        if (upgradeCard === null || this._isDeclaredInitialCard(definition, upgradeCardId)) {
          return {
            ok: false,
            code: CardErrorCodes.FACTION_UPGRADE_CONTENT_PENDING,
            details: {
              faction_id: factionId,
              required_level: nextLevel,
              card_id: upgradeCardId,
            },
          };
        }
        newlyUnlocked.push(upgradeCardId);
        nextLevel += 1;
      }
    }

    const previousPollution = state.pollution;
    state.pollution = nextPollution;
    if (nextPollution >= collapseThreshold) {
      state.condition.markCollapsed();
      state.clearFaceUp();
      state.clearInternalMonthEntry();
      this._runState.collectEvidence(`faction_collapse:${factionId}`, "faction_collapse", {
        faction_id: factionId,
        month: this._runState.month,
      });
    } else {
      for (const cardId of newlyUnlocked) {
        state.addUpgradeSpecial(cardId);
        state.upgradeLevel += 1;
      }
    }

    this._runState.recordEvent("faction_pollution_changed", {
      faction_id: factionId,
      from: previousPollution,
      to: state.pollution,
      upgrade_level: state.upgradeLevel,
      collapsed: state.collapsed,
    });
    return {
      ok: true,
      changed: true,
      pollution: state.pollution,
      upgrade_level: state.upgradeLevel,
      collapsed: state.collapsed,
      newly_unlocked: newlyUnlocked,
    };
  }

  private _ruleConfig(): RuleConfig {
    if (this._runState !== null && this._runState.ruleConfig !== null) {
      return this._runState.ruleConfig;
    }
    return new RuleConfig();
  }

  registerPermanentlyRemovedSpecial(factionId: string, entryId: string): Record<string, unknown> {
    if (this._runState === null) return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED };
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) return { ok: false, code: CardErrorCodes.TARGET_NOT_FOUND };
    if (state.collapsed) return { ok: false, code: CardErrorCodes.FACTION_DECK_COLLAPSED };
    if (state.permanentlyRemovedSpecialEntryIds.includes(entryId)) {
      return { ok: true, changed: false, entry_id: entryId };
    }
    for (const entry of [...state.queue, ...state.discardPile]) {
      if (
        entry !== null &&
        entry.entryId === entryId &&
        entry.source === FactionDeckEntry.SOURCE_FACTION &&
        entry.deckRole === "special"
      ) {
        state.addPermanentlyRemovedSpecial(entryId);
        this._runState.recordEvent("faction_special_permanently_removed", {
          faction_id: factionId,
          entry_id: entryId,
        });
        return { ok: true, changed: true, entry_id: entryId };
      }
    }
    return {
      ok: false,
      code: CardErrorCodes.FACTION_SPECIAL_REMOVAL_INVALID,
      details: { faction_id: factionId, entry_id: entryId },
    };
  }

  isCollapsed(factionId: string): boolean {
    if (this._runState === null) return false;
    const state = this._runState.getFactionDeck(factionId);
    return state !== null && state.collapsed;
  }

  private _isDeclaredInitialCard(definition: FactionDeckDefinition, cardId: string): boolean {
    for (const entryData of definition.initialEntries) {
      if (String(entryData.card_id ?? "") === cardId) return true;
    }
    return false;
  }

  refill(factionId: string): number {
    if (this._contentDb === null || this._runState === null) return 0;
    const state = this._runState.getFactionDeck(factionId);
    const definition = this._contentDb.getFactionDeckDefinition(factionId);
    if (state === null || definition === null) return 0;
    if (state.collapsed) return -2;
    if (definition.schemaVersion === 2) return -1;
    state.setQueue(this._buildNativeQueue(definition));
    state.markInitialized();
    return state.queue.length;
  }

  private _appendPlayedSnapshot(state: FactionDeckState, entry: FactionDeckEntry): void {
    if (state === null || entry === null) return;
    for (const historicalEntry of state.played) {
      if (historicalEntry !== null && historicalEntry.entryId === entry.entryId) return;
    }
    const snapshot = entry.copyEntry();
    snapshot.state = FactionDeckEntry.STATE_PLAYED;
    state.appendPlayedEntry(snapshot);
  }

  validateInsert(factionId: string, instanceId: string, position: number): ValidationResult {
    const base: Record<string, unknown> = {
      faction_id: factionId,
      instance_id: instanceId,
      position,
    };
    if (this._contentDb === null) {
      return ValidationResult.failure(CardErrorCodes.CONTENT_NOT_LOADED, base);
    }
    if (this._runState === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    const state = this._runState.getFactionDeck(factionId);
    const definition = this._contentDb.getFactionDeckDefinition(factionId);
    if (state === null || definition === null) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    if (state.collapsed) {
      return ValidationResult.failure(CardErrorCodes.FACTION_DECK_COLLAPSED, base);
    }
    if (position < 0 || position > state.queue.length) {
      return ValidationResult.failure(CardErrorCodes.INVALID_POSITION, base);
    }
    const band = FactionDeckService.positionBand(position, state.queue.length);
    if (band === "invalid") {
      return ValidationResult.failure(CardErrorCodes.INVALID_POSITION, {
        faction_id: factionId,
        position,
        queue_size: state.queue.length,
      });
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    if (
      instance.zone === CardInstance.ZONE_DESTROYED ||
      instance.state === CardInstance.STATE_DESTROYED
    ) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "destroyed",
        instance_id: instanceId,
        faction_id: factionId,
        position,
      });
    }
    const card = this._contentDb.getCard(instance.definitionId);
    if (card === null) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    if (card.type !== CardType.DARK && card.type !== CardType.ACTION) {
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "card_type",
        instance_id: instanceId,
        faction_id: factionId,
        position,
      });
    }
    if (
      card.type === CardType.DARK &&
      this.getPendingDarkCount(factionId) >= this._ruleConfig().factionMaxPendingDarkCards
    ) {
      return ValidationResult.failure(CardErrorCodes.DUPLICATE_INSERT, base);
    }
    if (
      card.type === CardType.DARK &&
      String(card.typeProfile.handler_id ?? "") === FactionDeckService.SHELL_HANDLER_ID
    ) {
      const existingShells = this.countPendingDarkByHandler(
        factionId,
        FactionDeckService.SHELL_HANDLER_ID,
      );
      if (existingShells >= FactionDeckService.SHELL_MAX_PER_FACTION) {
        const shellDetails = deepClone(base);
        shellDetails.reason = "shell_limit_reached";
        shellDetails.limit = FactionDeckService.SHELL_MAX_PER_FACTION;
        shellDetails.existing = existingShells;
        return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, shellDetails);
      }
    }
    return ValidationResult.success(base);
  }

  insert(factionId: string, instanceId: string, position: number): StateResult {
    const validation = this.validateInsert(factionId, instanceId, position);
    if (!validation.ok) {
      return StateResult.failure(validation.code, validation.details);
    }
    const instance = this._runState!.getInstance(instanceId);
    const card =
      instance !== null ? this._contentDb!.getCard(instance.definitionId) : null;
    const state = this._runState!.getFactionDeck(factionId);
    if (instance === null || card === null || state === null) {
      return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, validation.details);
    }
    const source =
      card.type === CardType.DARK
        ? FactionDeckEntry.SOURCE_DARK
        : FactionDeckEntry.SOURCE_ACTION;
    const eventStart = this._runState!.eventLog.size();
    const entry = new FactionDeckEntry();
    entry.entryId = this._allocateEntryId();
    entry.cardId = card.id;
    entry.instanceId = instanceId;
    entry.source = source;
    entry.insertedBy = RunState.OWNER_PLAYER;
    entry.insertedMonth = this._runState!.month;
    entry.insertedPosition = position;
    entry.insertedBand = FactionDeckService.positionBand(position, state.queue.length);
    entry.state = FactionDeckEntry.STATE_QUEUED;
    entry.revealed = false;
    state.insertQueueEntry(position, entry);
    instance.zone = CardInstance.ZONE_FACTION_DECK;
    instance.placementTargetId = `target.faction_deck.${factionId}`;
    this._runState!.advanceRevision();

    if (source === FactionDeckEntry.SOURCE_DARK) {
      this._runState!.recordEvent("dark_card_inserted", {
        faction_id: factionId,
        position,
        month: this._runState!.month,
        revision: this._runState!.revision,
      });
    } else {
      this._runState!.recordEvent("faction_deck_inserted", {
        faction_id: factionId,
        entry_id: entry.entryId,
        card_id: entry.cardId,
        instance_id: instanceId,
        source,
        position,
        month: this._runState!.month,
        revision: this._runState!.revision,
      });
    }

    const events = this._runState!.eventLog.getEventsFrom(eventStart).map((ev) => ({
      kind: String(ev.kind ?? ""),
      payload: ev,
    }));
    const result = StateResult.success({}, events);
    result.details = deepClone(validation.details);
    result.details.source = source;
    if (source === FactionDeckEntry.SOURCE_DARK) {
      delete result.details.instance_id;
    } else {
      result.details.entry_id = entry.entryId;
    }
    return result;
  }

  static positionBand(position: number, queueSize: number): string {
    if (position < 0 || position > queueSize || queueSize <= 0) return "invalid";
    if (position === queueSize) return "bottom";
    const edgeSize = maxi(floori(queueSize * 0.2), 1);
    if (position < edgeSize) return "top";
    if (position >= queueSize - edgeSize) return "bottom";
    return "mid";
  }

  insertAction(factionId: string, instanceId: string, position: number): StateResult {
    return this.insert(factionId, instanceId, position);
  }

  getPendingDarkCount(factionId: string): number {
    if (this._runState === null) return 0;
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) return 0;
    return FactionDeckService.countPendingDark(state.queue);
  }

  countPendingDarkByHandler(factionId: string, handlerId: string): number {
    if (this._runState === null || this._contentDb === null || handlerId.length === 0) return 0;
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) return 0;
    let count = 0;
    for (const entry of state.queue) {
      if (
        entry === null ||
        entry.source !== FactionDeckEntry.SOURCE_DARK ||
        entry.state !== FactionDeckEntry.STATE_QUEUED
      ) {
        continue;
      }
      const card = this._contentDb.getCard(entry.cardId);
      if (card !== null && String(card.typeProfile.handler_id ?? "") === handlerId) {
        count += 1;
      }
    }
    return count;
  }

  static countPendingDark(entries: FactionDeckEntry[]): number {
    let count = 0;
    for (const entry of entries) {
      if (
        entry !== null &&
        entry.source === FactionDeckEntry.SOURCE_DARK &&
        entry.state === FactionDeckEntry.STATE_QUEUED
      ) {
        count += 1;
      }
    }
    return count;
  }

  private _buildNativeQueue(definition: FactionDeckDefinition): FactionDeckEntry[] {
    const entries: FactionDeckEntry[] = [];
    if (definition.schemaVersion === 2) {
      for (const entryData of definition.initialEntries) {
        const entry = this._createNativeEntry(
          definition.factionId,
          String(entryData.card_id ?? ""),
          String(entryData.role ?? "legacy"),
        );
        const declaredEntryId = String(entryData.entry_id ?? "");
        if (declaredEntryId.length > 0) {
          entry.entryId = declaredEntryId;
          this._knownEntryIds.add(declaredEntryId);
        }
        entries.push(entry);
      }
      return entries;
    }
    if (definition.orderedCardIds.length > 0) {
      for (const cardId of definition.orderedCardIds) {
        entries.push(this._createNativeEntry(definition.factionId, cardId, "legacy"));
      }
      return entries;
    }
    for (const [typeText, countVal] of Object.entries(definition.cardPool)) {
      const cardType = ContentUtils.cardTypeFromString(typeText);
      if (cardType < 0) continue;
      const count = toInt(countVal, 0);
      if (count <= 0 || this._contentDb === null) continue;
      const candidates = this._contentDb.getCardsByType(cardType);
      if (candidates.length === 0) continue;
      const factionTag = `faction.${definition.factionId}`;
      let filtered = candidates.filter((c) => c.tags.includes(factionTag));
      if (filtered.length === 0) filtered = candidates;
      const ids = filtered.map((c) => c.id).sort();
      for (let index = 0; index < count; index++) {
        const cardId = ids[index % ids.length]!;
        entries.push(this._createNativeEntry(definition.factionId, cardId, "legacy"));
      }
    }
    return entries;
  }

  private _createNativeEntry(
    _factionId: string,
    cardId: string,
    deckRole = "legacy",
  ): FactionDeckEntry {
    const entry = new FactionDeckEntry();
    entry.entryId = this._allocateEntryId();
    entry.cardId = cardId;
    entry.deckRole = deckRole;
    entry.instanceId = "";
    entry.source = FactionDeckEntry.SOURCE_FACTION;
    entry.insertedBy = "faction";
    entry.insertedMonth = this._runState !== null ? this._runState.month : 0;
    entry.state = FactionDeckEntry.STATE_QUEUED;
    entry.revealed = false;
    return entry;
  }

  private _allocateEntryId(): string {
    let entryId = "";
    while (entryId.length === 0 || this._entryIdIsInUse(entryId)) {
      const serialStr = String(this._nextEntrySerial).padStart(4, "0");
      entryId = `entry.${serialStr}`;
      this._nextEntrySerial += 1;
    }
    this._knownEntryIds.add(entryId);
    return entryId;
  }

  private _entryIdIsInUse(entryId: string): boolean {
    if (this._knownEntryIds.has(entryId)) return true;
    if (this._runState === null) return false;
    for (const state of this._runState.getFactionDecks()) {
      if (state.permanentlyRemovedSpecialEntryIds.includes(entryId)) return true;
      if (state.faceUp !== null && state.faceUp.entryId === entryId) return true;
      if (state.internalMonthEntry !== null && state.internalMonthEntry.entryId === entryId) {
        return true;
      }
      for (const entry of [...state.queue, ...state.discardPile, ...state.played]) {
        if (entry !== null && entry.entryId === entryId) return true;
      }
    }
    return false;
  }
}
