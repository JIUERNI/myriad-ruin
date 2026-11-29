// Source: Myriad_Ruin/src/cards/rules/endgame/endgame_action_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { RuleConfig } from "../../content/rule_config";
import { deepClone, maxi, mini, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { EndgameState } from "../../state/endgame_state";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";

export class EndgameActionService {
  static readonly DRAGON_REQUIRED_IMMORTAL_ART = 5;
  static readonly DRAGON_REQUIRED_MONTH = 6;
  static readonly TRUTH_EXPOSED_EVIDENCE = "truth_exposed";
  static readonly TRUTH_REQUIRED_EVIDENCE = 3;

  static readonly DRAGON_THRESHOLD = 60;
  static readonly DRAGON_SPAWN_FACTION = "data_sanctum";
  static readonly DRAGON_REQUIRED_ORIGIN_FORBIDDEN = "data_sanctum";
  static readonly DRAGON_REPUTATION_REWARD = 3;
  static readonly DRAGON_FEED_INTERVAL_MONTHS = 1;
  static readonly DRAGON_RAMPAGE_DESTROYED_NODES = 3;
  static readonly DRAGON_MAX_CITY_SEGMENTS = 3;
  static readonly DRAGON_FEED_DEFAULT_COST = 5;

  static readonly FLAG_DRAGON_SPAWNED = "dragon_spawned";
  static readonly FLAG_DRAGON_SPAWN_DUE_MONTH = "dragon_spawn_due_month";
  static readonly FLAG_DRAGON_SPAWN_MONTH = "dragon_spawn_month";
  static readonly FLAG_DRAGON_FEED_DUE_MONTH = "dragon_feed_due_month";
  static readonly FLAG_DRAGON_POSITION = "dragon_position";
  static readonly FLAG_DRAGON_LEFT_CITY = "dragon_left_city";
  static readonly FLAG_DESTROYED_LOCATIONS = "destroyed_locations";

  static readonly FLAG_NANTIANMEN_CLOSED = "nantianmen_closed";
  static readonly FLAG_WORLD_DOUBTS_GODS = "world_doubts_gods";
  static readonly FLAG_EXPELLED_PERSONS = "expelled_persons";

  static readonly ENDING_AGENT_DEATH = "ending.agent_death";
  static readonly NANTIANMEN_FACTION_ID = "nantianmen";
  static readonly FACTIONS: readonly string[] = [
    "yiti",
    "jiulv",
    "data_sanctum",
    "nantianmen",
  ];

  static readonly CITY_NODE_IDS: readonly string[] = [
    "node.tavern",
    "node.brothel",
    "node.escort",
    "node.yamen",
    "node.study",
    "node.casino",
    "node.black_market",
  ];

  private _state: RunState | null;
  private _contentDb: ContentDB | null;

  constructor(state: RunState | null, contentDb: ContentDB | null = null) {
    this._state = state;
    this._contentDb = contentDb;
  }

  tameDragon(): StateResult {
    if (this._state === null || !this._state.endgame || !this._state.player) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this._state.endgame.dragonTamed()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "dragon_already_tamed",
      });
    }
    if (this._state.player.attribute("immortal_art") < EndgameActionService.DRAGON_REQUIRED_IMMORTAL_ART) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "requires_immortal_art_5",
        required: EndgameActionService.DRAGON_REQUIRED_IMMORTAL_ART,
        actual: this._state.player.attribute("immortal_art"),
      });
    }
    if (this._state.month < EndgameActionService.DRAGON_REQUIRED_MONTH) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "requires_later_month",
        required: EndgameActionService.DRAGON_REQUIRED_MONTH,
        actual: this._state.month,
      });
    }
    this._state.endgame.setDragonTamed(true);
    const details = { dragon_tamed: true, month: this._state.month };
    this._state.recordEvent("dragon_tamed", details);
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("dragon_tamed", details);
  }

  checkDragonSpawn(): Record<string, unknown> {
    if (this._state === null || !this._state.endgame) {
      return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED, spawned: false };
    }
    if (this._state.flags[EndgameActionService.FLAG_DRAGON_SPAWNED] === true) {
      return {
        ok: true,
        spawned: true,
        already_spawned: true,
        spawn_month: toInt(this._state.flags[EndgameActionService.FLAG_DRAGON_SPAWN_MONTH], 0),
      };
    }
    const sanctum = this._state.getFactionDeck(EndgameActionService.DRAGON_SPAWN_FACTION);
    if (sanctum === null || !sanctum.collapsed) {
      return { ok: true, spawned: false, reason: "sanctum_not_collapsed" };
    }
    let dueMonth = toInt(this._state.flags[EndgameActionService.FLAG_DRAGON_SPAWN_DUE_MONTH], 0);
    if (dueMonth <= 0) {
      let collapseMonth = this._sanctumCollapseMonth();
      if (collapseMonth <= 0) {
        collapseMonth = this._state.month;
      }
      dueMonth = collapseMonth + 1;
      this._state.setFlag(EndgameActionService.FLAG_DRAGON_SPAWN_DUE_MONTH, dueMonth);
    }
    if (this._state.month < dueMonth) {
      return { ok: true, spawned: false, reason: "waiting_next_month", due_month: dueMonth };
    }
    this._state.setFlag(EndgameActionService.FLAG_DRAGON_SPAWNED, true);
    this._state.setFlag(EndgameActionService.FLAG_DRAGON_SPAWN_MONTH, this._state.month);
    this._state.setFlag(EndgameActionService.FLAG_DRAGON_POSITION, 0);
    const details = {
      spawned: true,
      month: this._state.month,
      location: "city_north",
    };
    this._state.recordEvent("dragon_spawned", deepClone(details));
    this._state.advanceRevision();
    return { ok: true, spawned: true, month: this._state.month, location: "city_north" };
  }

  canAttemptDragonBranch(): ValidationResult {
    if (this._state === null || !this._state.endgame || !this._state.player) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this._state.isRunEnded()) {
      return ValidationResult.failure(CardErrorCodes.RUN_ENDED);
    }
    if (this._state.endgame.dragonTamed()) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "dragon_already_tamed",
      });
    }
    const origin = this._originFaction();
    if (origin === EndgameActionService.DRAGON_REQUIRED_ORIGIN_FORBIDDEN) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "forbidden_origin",
        origin_faction: origin,
      });
    }
    const spawned = this._state.flags[EndgameActionService.FLAG_DRAGON_SPAWNED] === true;
    const sanctum = this._state.getFactionDeck(EndgameActionService.DRAGON_SPAWN_FACTION);
    const sanctumCollapsed = sanctum !== null && sanctum.collapsed;
    const compat =
      this._state.player.attribute("immortal_art") >= EndgameActionService.DRAGON_REQUIRED_IMMORTAL_ART &&
      this._state.month >= EndgameActionService.DRAGON_REQUIRED_MONTH;
    if (!spawned && !sanctumCollapsed && !compat) {
      return ValidationResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "dragon_not_spawned",
      });
    }
    return ValidationResult.success({
      threshold: EndgameActionService.DRAGON_THRESHOLD,
      immortal_art_bonus: this._state.player.attribute("immortal_art"),
      origin_faction: origin,
      compatibility_mode: !spawned && !sanctumCollapsed,
    });
  }

  attemptTameDragonBranch(commitHand = true): StateResult {
    const verdict = this.canAttemptDragonBranch();
    if (!verdict.ok || this._state === null) {
      return StateResult.failure(verdict.code, verdict.details);
    }
    let committed: { dark: number; person: number; item: number; instance_ids: string[] } = {
      dark: 0,
      person: 0,
      item: 0,
      instance_ids: [],
    };
    if (commitHand) {
      committed = this._commitHandCards();
    }
    const immortalArt = this._state.player.attribute("immortal_art");
    const score = this._state.endgame.attackScore(this._resolvedRules()) + immortalArt;
    const passed = score >= EndgameActionService.DRAGON_THRESHOLD;
    const details: Record<string, unknown> = {
      passed,
      score,
      threshold: EndgameActionService.DRAGON_THRESHOLD,
      immortal_art: immortalArt,
      committed: deepClone(committed),
      month: this._state.month,
    };
    if (passed) {
      this._state.endgame.setDragonTamed(true);
      this._state.setFlag(EndgameActionService.FLAG_DRAGON_SPAWNED, true);
      this._state.player.applyAttribute("reputation", EndgameActionService.DRAGON_REPUTATION_REWARD);
      this._setAllFactionsFearful();
      this._state.setFlag(
        EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH,
        this._state.month + EndgameActionService.DRAGON_FEED_INTERVAL_MONTHS,
      );
      details.dragon_tamed = true;
      details.reputation_reward = EndgameActionService.DRAGON_REPUTATION_REWARD;
      details.feed_due_month = toInt(
        this._state.flags[EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH],
        0,
      );
      this._state.recordEvent("dragon_branch_tamed", deepClone(details));
      this._state.advanceRevision();
      return StateResult.success(details).withEvent("dragon_branch_tamed", details);
    }
    this._state.markRunEnded(EndgameActionService.ENDING_AGENT_DEATH);
    const destroyed = this._destroyRandomCityNodes(
      EndgameActionService.DRAGON_RAMPAGE_DESTROYED_NODES,
    );
    details.ending = EndgameActionService.ENDING_AGENT_DEATH;
    details.reason = "dragon_taming_failed";
    details.destroyed_locations = destroyed;
    this._state.recordEvent("dragon_branch_failed", deepClone(details));
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("dragon_branch_failed", details);
  }

  tickDragonMonth(): Record<string, unknown> {
    if (this._state === null || !this._state.endgame || !this._state.endgame.dragonTamed()) {
      return { ok: true, moved: false, reason: "no_dragon" };
    }
    const dueMonth = toInt(this._state.flags[EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH], 0);
    if (dueMonth <= 0) {
      const nextDue = this._state.month + EndgameActionService.DRAGON_FEED_INTERVAL_MONTHS;
      this._state.setFlag(EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH, nextDue);
      return { ok: true, moved: false, reason: "fed", feed_due_month: nextDue };
    }
    if (this._state.month < dueMonth) {
      return { ok: true, moved: false, reason: "not_due", feed_due_month: dueMonth };
    }
    if (this._state.flags[EndgameActionService.FLAG_DRAGON_LEFT_CITY] === true) {
      return { ok: true, moved: false, reason: "left_city" };
    }
    const position = toInt(this._state.flags[EndgameActionService.FLAG_DRAGON_POSITION], 0) + 1;
    this._state.setFlag(EndgameActionService.FLAG_DRAGON_POSITION, position);
    let destroyed: string[] = [];
    if (position <= EndgameActionService.DRAGON_MAX_CITY_SEGMENTS) {
      destroyed = this._destroyRandomCityNodes(1);
    } else {
      this._state.setFlag(EndgameActionService.FLAG_DRAGON_LEFT_CITY, true);
    }
    this._state.setFlag(
      EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH,
      this._state.month + EndgameActionService.DRAGON_FEED_INTERVAL_MONTHS,
    );
    const details = {
      moved: true,
      position,
      destroyed_locations: destroyed,
      left_city: this._state.flags[EndgameActionService.FLAG_DRAGON_LEFT_CITY] === true,
      month: this._state.month,
    };
    this._state.recordEvent("dragon_moved", deepClone(details));
    this._state.advanceRevision();
    return { ok: true, moved: true, position, destroyed_locations: destroyed };
  }

  feedDragon(cost = EndgameActionService.DRAGON_FEED_DEFAULT_COST): StateResult {
    if (this._state === null || !this._state.endgame || !this._state.player) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (!this._state.endgame.dragonTamed()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "dragon_not_tamed",
      });
    }
    if (!this._state.player.canAfford(cost)) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: cost,
        available: this._state.player.money(),
      });
    }
    this._state.player.spendMoney(cost, "dragon_feed");
    this._state.setFlag(
      EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH,
      this._state.month + EndgameActionService.DRAGON_FEED_INTERVAL_MONTHS,
    );
    const details = {
      cost,
      feed_due_month: toInt(
        this._state.flags[EndgameActionService.FLAG_DRAGON_FEED_DUE_MONTH],
        0,
      ),
      money_left: this._state.player.money(),
    };
    this._state.recordEvent("dragon_fed", deepClone(details));
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("dragon_fed", details);
  }

  private _originFaction(): string {
    if (this._state === null) {
      return "";
    }
    if (this._state.vision && this._state.vision.originFaction().length > 0) {
      return this._state.vision.originFaction();
    }
    return String(this._state.flags.lineage_origin_faction ?? "");
  }

  private _sanctumCollapseMonth(): number {
    if (this._state === null || !this._state.eventLog) {
      return 0;
    }
    let foundMonth = 0;
    for (const event of this._state.eventLog.getEvents()) {
      if (String(event.kind ?? "") !== "evidence_collected") continue;
      if (String(event.source ?? "") !== "faction_collapse") continue;
      if (String(event.faction_id ?? "") !== EndgameActionService.DRAGON_SPAWN_FACTION) continue;
      foundMonth = maxi(foundMonth, toInt(event.month, 0));
    }
    return foundMonth;
  }

  private _setAllFactionsFearful(): void {
    if (this._state === null) {
      return;
    }
    for (const factionId of EndgameActionService.FACTIONS) {
      const deck = this._state.getFactionDeck(factionId);
      if (deck === null) continue;
      deck.condition.setStance("fearful");
      this._state.recordEvent("faction_stance_changed", {
        faction_id: factionId,
        stance: "fearful",
        source: "dragon_tamed",
        month: this._state.month,
      });
    }
  }

  private _destroyRandomCityNodes(count: number): string[] {
    const result: string[] = [];
    if (this._state === null || count <= 0) {
      return result;
    }
    const rawAlready = this._state.flags[EndgameActionService.FLAG_DESTROYED_LOCATIONS];
    const already: unknown[] = Array.isArray(rawAlready) ? [...rawAlready] : [];
    const candidates: string[] = [];
    for (const nodeId of EndgameActionService.CITY_NODE_IDS) {
      if (!already.includes(nodeId)) {
        candidates.push(nodeId);
      }
    }
    const rng = this._state.getRngStream("events");
    for (let index = candidates.length - 1; index > 0; index--) {
      const swapIndex = rng !== null ? rng.randiRange(0, index) : index;
      const swapValue = candidates[index]!;
      candidates[index] = candidates[swapIndex]!;
      candidates[swapIndex] = swapValue;
    }
    const limit = mini(count, candidates.length);
    for (let index = 0; index < limit; index++) {
      const nodeId = candidates[index]!;
      already.push(nodeId);
      result.push(nodeId);
      this._lockCityNode(nodeId);
    }
    this._state.setFlag(EndgameActionService.FLAG_DESTROYED_LOCATIONS, already);
    return result;
  }

  private _lockCityNode(nodeId: string): void {
    if (this._state === null) {
      return;
    }
    const nodeSuffix = nodeId.startsWith("node.") ? nodeId.slice("node.".length) : nodeId;
    const prefix = `target.slot.${nodeSuffix}.`;
    for (const targetId of Object.keys(this._state.targets)) {
      if (!targetId.startsWith(prefix)) continue;
      this._state.ensureTarget(targetId).setLocked(true, "dragon_rampage");
    }
  }

  private _commitHandCards(): {
    dark: number;
    person: number;
    item: number;
    instance_ids: string[];
  } {
    const committed: {
      dark: number;
      person: number;
      item: number;
      instance_ids: string[];
      [key: string]: number | string[];
    } = {
      dark: 0,
      person: 0,
      item: 0,
      instance_ids: [],
    };
    if (this._state === null) {
      return committed;
    }
    for (const rawId of [...this._state.hand]) {
      const instanceId = String(rawId);
      if (!this._state.isInHand(instanceId)) continue;
      const instance = this._state.getInstance(instanceId);
      if (instance === null) continue;
      const kind = this._kindForCard(this._cardTypeOf(instance));
      if (kind.length === 0) continue;
      this._consumeHandInstance(instanceId, instance);
      committed[kind] = toInt(committed[kind], 0) + 1;
      committed.instance_ids.push(instanceId);
    }
    if (committed.dark > 0) {
      this._state.endgame.invest(EndgameState.KIND_DARK, committed.dark);
    }
    if (committed.person > 0) {
      this._state.endgame.invest(EndgameState.KIND_PERSON, committed.person);
    }
    if (committed.item > 0) {
      this._state.endgame.invest(EndgameState.KIND_ITEM, committed.item);
    }
    return committed;
  }

  private _cardTypeOf(instance: CardInstance | null): number {
    if (instance === null) return -1;
    if (this._contentDb !== null) {
      const definition = this._contentDb.getCard(instance.definitionId);
      if (definition !== null) {
        return definition.type;
      }
    }
    const cardId = instance.definitionId;
    if (cardId.startsWith("card.dark.")) return CardType.DARK;
    if (cardId.startsWith("card.person.")) return CardType.PERSON;
    if (cardId.startsWith("card.contact.")) return CardType.CONTACT;
    if (cardId.startsWith("card.item.")) return CardType.ITEM;
    return -1;
  }

  private _kindForCard(cardType: number): string {
    switch (cardType) {
      case CardType.DARK:
        return EndgameState.KIND_DARK;
      case CardType.PERSON:
      case CardType.CONTACT:
        return EndgameState.KIND_PERSON;
      case CardType.ITEM:
        return EndgameState.KIND_ITEM;
      default:
        return "";
    }
  }

  private _consumeHandInstance(instanceId: string, instance: CardInstance): void {
    if (this._state === null) return;
    this._state.removeFromHand(instanceId);
    if (this._state.items) {
      this._state.items.remove(instanceId);
    }
    instance.state = CardInstance.STATE_DESTROYED;
    instance.zone = CardInstance.ZONE_DESTROYED;
    instance.placementTargetId = "";
  }

  private _resolvedRules(): RuleConfig {
    if (this._state !== null && this._state.ruleConfig !== null) {
      return this._state.ruleConfig;
    }
    return new RuleConfig();
  }

  glanceBeyond(): StateResult {
    if (this._state === null || !this._state.endgame) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this._state.endgame.glanceUsed()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "glance_already_used",
      });
    }
    this._state.endgame.markGlanceUsed();
    this._state.markRunEnded(EndgameActionService.ENDING_AGENT_DEATH);
    const details = {
      ending: EndgameActionService.ENDING_AGENT_DEATH,
      reason: "glance_beyond",
      month: this._state.month,
    };
    this._state.recordEvent("glance_beyond", details);
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("glance_beyond", details);
  }

  exposeTruth(): StateResult {
    if (this._state === null || !this._state.endgame) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this._state.endgame.truthExposed()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "truth_already_exposed",
      });
    }
    const evidenceCount = this._state.endgame.evidenceIds().length;
    if (evidenceCount < EndgameActionService.TRUTH_REQUIRED_EVIDENCE) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "requires_evidence",
        required: EndgameActionService.TRUTH_REQUIRED_EVIDENCE,
        actual: evidenceCount,
      });
    }
    this._state.endgame.markTruthExposed();
    this._state.collectEvidence(EndgameActionService.TRUTH_EXPOSED_EVIDENCE, "expose_truth", {
      month: this._state.month,
    });
    const expelledPersons = this._expelNantianmenPersons();
    this._state.setFlag(EndgameActionService.FLAG_NANTIANMEN_CLOSED, true);
    this._state.setFlag(EndgameActionService.FLAG_WORLD_DOUBTS_GODS, true);
    this._state.setFlag(EndgameActionService.FLAG_EXPELLED_PERSONS, [...expelledPersons]);
    const details = {
      truth_exposed: true,
      evidence_count: this._state.endgame.evidenceIds().length,
      month: this._state.month,
      nantianmen_closed: true,
      world_doubts_gods: true,
      expelled_persons: [...expelledPersons],
    };
    this._state.recordEvent("truth_exposed", details);
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("truth_exposed", details);
  }

  private _expelNantianmenPersons(): string[] {
    const expelled: string[] = [];
    if (this._state === null || !this._state.persons) {
      return expelled;
    }
    for (const personId of this._state.persons.assignedTo(EndgameActionService.NANTIANMEN_FACTION_ID)) {
      if (this._state.persons.markDead(personId, true)) {
        expelled.push(personId);
      }
    }
    return expelled;
  }
}
