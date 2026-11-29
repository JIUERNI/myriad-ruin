// Source: Myriad_Ruin/src/cards/rules/faction/sect_tournament_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { clampf, clampi, deepClone, floori, maxi, mini, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { RankState } from "../../state/rank_state";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import { CheckExecutor } from "../resolution/check_executor";
import type { FactionDeckService } from "./faction_deck_service";

export class SectTournamentService {
  static readonly FACTION_ID = "jiulv";
  static readonly STAGE_ATTRIBUTES: readonly string[] = [
    "physique",
    "intelligence",
    "immortal_art",
  ];
  static readonly STAGE_KEYS: readonly string[] = ["physique", "intelligence", "immortal_art"];
  static readonly WINDOW_MONTHS = 5;
  static readonly DEFAULT_DIFFICULTIES: readonly number[] = [8, 8, 8];
  static readonly DARK_OVERRIDE_EXPOSURE = 15;
  static readonly POSTPONE_SANITY_COST = 1;
  static readonly POSTPONE_EXPOSURE = 2;
  static readonly BRIBES: readonly number[] = [5, 10, 15];
  static readonly BRIBE_DIFFICULTY_STEP = 5;
  static readonly REPORT_REPUTATION_REQUIRED = 2;
  static readonly WITNESS_SEGMENTS_REQUIRED = 1;

  static readonly FLAG_ACTIVE = "sect_tournament_active";
  static readonly FLAG_STATUS = "sect_tournament_status";
  static readonly FLAG_STARTED_MONTH = "sect_tournament_started_month";
  static readonly FLAG_DEADLINE_MONTH = "sect_tournament_deadline_month";
  static readonly FLAG_STAGE_INDEX = "sect_tournament_stage_index";
  static readonly FLAG_DIFFICULTIES = "sect_tournament_difficulties";
  static readonly FLAG_CHECK_MODE = "sect_tournament_check_mode";
  static readonly FLAG_RESULTS = "sect_tournament_results";
  static readonly FLAG_BRIBE_COUNT = "sect_tournament_bribe_count";
  static readonly FLAG_EXPIRED_RECORDED = "sect_tournament_expired_recorded";

  static readonly STATUS_IDLE = "idle";
  static readonly STATUS_ACTIVE = "active";
  static readonly STATUS_COMPLETED = "completed";
  static readonly STATUS_EXPIRED = "expired";

  static readonly PATH_HARD_FIGHT = "hard_fight";
  static readonly PATH_DARK_OVERRIDE = "dark_override";
  static readonly PATH_POSTPONE = "postpone";
  static readonly PATH_BRIBE_JUDGE = "bribe_judge";
  static readonly PATH_REPORT_OPPONENT = "report_opponent";
  static readonly PATH_EXTRACT_WITNESS = "extract_witness";

  private _state: RunState | null;
  private _factionDeck: FactionDeckService | null;
  private _contentDb: ContentDB | null;

  constructor(
    state: RunState | null,
    factionDeck: FactionDeckService | null = null,
    contentDb: ContentDB | null = null,
  ) {
    this._state = state;
    this._factionDeck = factionDeck;
    this._contentDb = contentDb;
  }

  start(force = false): StateResult {
    if (this._state === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    this._refreshDeadline();
    if (this.isActive()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_already_active",
        deadline_month: this.deadlineMonth(),
      });
    }
    if (!force && this._playerTier() < RankState.TIER_CYAN) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        reason: "requires_cyan_tier",
        tier: this._playerTier(),
      });
    }
    const startMonth = this._state.month;
    const deadline = startMonth + SectTournamentService.WINDOW_MONTHS;
    this._state.setFlag(SectTournamentService.FLAG_ACTIVE, true);
    this._state.setFlag(SectTournamentService.FLAG_STATUS, SectTournamentService.STATUS_ACTIVE);
    this._state.setFlag(SectTournamentService.FLAG_STARTED_MONTH, startMonth);
    this._state.setFlag(SectTournamentService.FLAG_DEADLINE_MONTH, deadline);
    this._state.setFlag(SectTournamentService.FLAG_STAGE_INDEX, 0);
    this._state.setFlag(SectTournamentService.FLAG_RESULTS, []);
    this._state.setFlag(SectTournamentService.FLAG_BRIBE_COUNT, 0);
    this._state.setFlag(SectTournamentService.FLAG_EXPIRED_RECORDED, false);
    if (!(SectTournamentService.FLAG_DIFFICULTIES in this._state.flags)) {
      this._state.setFlag(SectTournamentService.FLAG_DIFFICULTIES, [
        ...SectTournamentService.DEFAULT_DIFFICULTIES,
      ]);
    }
    if (!(SectTournamentService.FLAG_CHECK_MODE in this._state.flags)) {
      this._state.setFlag(SectTournamentService.FLAG_CHECK_MODE, "threshold");
    }
    const details: Record<string, unknown> = {
      started_month: startMonth,
      deadline_month: deadline,
      window_months: SectTournamentService.WINDOW_MONTHS,
      tier: this._playerTier(),
    };
    this._state.recordEvent("sect_tournament_started", deepClone(details));
    return StateResult.success(details).withEvent("sect_tournament_started", details);
  }

  status(): string {
    this._refreshDeadline();
    if (this._state === null) return SectTournamentService.STATUS_IDLE;
    return String(
      this._state.getFlag(SectTournamentService.FLAG_STATUS, SectTournamentService.STATUS_IDLE),
    );
  }

  isActive(): boolean {
    return this.status() === SectTournamentService.STATUS_ACTIVE;
  }

  isCompleted(): boolean {
    return this.status() === SectTournamentService.STATUS_COMPLETED;
  }

  isExpired(): boolean {
    return this.status() === SectTournamentService.STATUS_EXPIRED;
  }

  startedMonth(): number {
    if (this._state === null) return 0;
    return toInt(this._state.getFlag(SectTournamentService.FLAG_STARTED_MONTH, 0), 0);
  }

  deadlineMonth(): number {
    if (this._state === null) return 0;
    return toInt(this._state.getFlag(SectTournamentService.FLAG_DEADLINE_MONTH, 0), 0);
  }

  currentStage(): number {
    if (this._state === null) return 0;
    return clampi(
      toInt(this._state.getFlag(SectTournamentService.FLAG_STAGE_INDEX, 0), 0),
      0,
      SectTournamentService.STAGE_ATTRIBUTES.length,
    );
  }

  currentAttribute(): string {
    const stage = this.currentStage();
    if (stage < 0 || stage >= SectTournamentService.STAGE_ATTRIBUTES.length) return "";
    return SectTournamentService.STAGE_ATTRIBUTES[stage] ?? "";
  }

  setDifficulties(newDifficulties: unknown[]): void {
    if (this._state === null) return;
    const values = this._difficulties();
    const limit = mini(newDifficulties.length, values.length);
    for (let index = 0; index < limit; index++) {
      values[index] = maxi(0, toInt(newDifficulties[index], 0));
    }
    this._state.setFlag(SectTournamentService.FLAG_DIFFICULTIES, values);
  }

  difficulties(): number[] {
    return this._difficulties();
  }

  setCheckMode(mode: string): void {
    if (this._state === null) return;
    this._state.setFlag(
      SectTournamentService.FLAG_CHECK_MODE,
      mode === "probability" ? "probability" : "threshold",
    );
  }

  attemptStage(
    path: string = SectTournamentService.PATH_HARD_FIGHT,
    params: Record<string, unknown> = {},
  ): StateResult {
    this._refreshDeadline();
    if (this._state === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this.isCompleted()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_completed",
      });
    }
    if (this.isExpired() || !this.isActive()) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    switch (path) {
      case SectTournamentService.PATH_DARK_OVERRIDE:
        return this.darkOverride(String(params.instance_id ?? ""));
      case SectTournamentService.PATH_POSTPONE:
        return this.postpone(String(params.instance_id ?? ""));
      case SectTournamentService.PATH_BRIBE_JUDGE:
        return this.bribeJudge(toInt(params.tiers, 1));
      case SectTournamentService.PATH_REPORT_OPPONENT:
        return this.reportOpponent();
      case SectTournamentService.PATH_EXTRACT_WITNESS:
        return this.extractWitness();
      default:
        return this._hardFight(params);
    }
  }

  private _hardFight(params: Record<string, unknown>): StateResult {
    const stage = this.currentStage();
    const attribute = this.currentAttribute();
    let difficulty = this._difficulty(stage);
    if ("difficulty" in params) {
      difficulty = maxi(0, toInt(params.difficulty, difficulty));
    }
    let mode = String(this._state!.getFlag(SectTournamentService.FLAG_CHECK_MODE, "threshold"));
    if ("mode" in params) {
      mode = String(params.mode ?? "") === "probability" ? "probability" : "threshold";
    }
    const spec: Record<string, unknown> = {
      type: mode,
      attribute,
      difficulty,
    };
    const attributes = this._state!.player ? this._state!.player.attributesView() : {};
    const executor = new CheckExecutor(this._state!.ruleConfig);
    const verdict = executor.resolve(spec, { attributes }, this._state!.getRngStream("checks"));
    const passed = Boolean(verdict.passed ?? false);
    const details: Record<string, unknown> = {
      stage,
      attribute,
      difficulty,
      mode,
      path: SectTournamentService.PATH_HARD_FIGHT,
      passed,
      check: deepClone(verdict),
      month: this._state!.month,
    };
    if (passed) {
      return this._advanceStage(SectTournamentService.PATH_HARD_FIGHT, details);
    }
    this._state!.recordEvent("sect_tournament_stage_failed", deepClone(details));
    return StateResult.success(details).withEvent("sect_tournament_stage_failed", details);
  }

  darkOverride(instanceId = ""): StateResult {
    if (!this.isActive() || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    const instance = this._findDarkCardInHand(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "dark_card_required",
      });
    }
    const stage = this.currentStage();
    this._consumeHandCard(instance);
    const exposureTotal = this._applyExposure(
      SectTournamentService.DARK_OVERRIDE_EXPOSURE,
      SectTournamentService.PATH_DARK_OVERRIDE,
    );
    const details: Record<string, unknown> = {
      stage,
      attribute: this.currentAttribute(),
      path: SectTournamentService.PATH_DARK_OVERRIDE,
      passed: true,
      dark_card_id: instance.definitionId,
      exposure_applied: SectTournamentService.DARK_OVERRIDE_EXPOSURE,
      exposure_total: exposureTotal,
      month: this._state.month,
    };
    return this._advanceStage(SectTournamentService.PATH_DARK_OVERRIDE, details);
  }

  postpone(instanceId = ""): StateResult {
    if (!this.isActive() || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    const instance = this._findDarkCardInHand(instanceId);
    if (instance === null) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "dark_card_required",
      });
    }
    const inserted = this._insertDarkIntoJiulv(instance);
    if (!inserted) {
      this._consumeHandCard(instance);
    }
    const sanityResult = this._state.player
      ? this._state.player.applySanity(
          -SectTournamentService.POSTPONE_SANITY_COST,
          SectTournamentService.PATH_POSTPONE,
        )
      : StateResult.success({});
    const exposureTotal = this._applyExposure(
      SectTournamentService.POSTPONE_EXPOSURE,
      SectTournamentService.PATH_POSTPONE,
    );
    const oldDeadline = this.deadlineMonth();
    const newDeadline = oldDeadline + 1;
    this._state.setFlag(SectTournamentService.FLAG_DEADLINE_MONTH, newDeadline);
    this._state.flow.setNoDrawMonth(SectTournamentService.FACTION_ID, this._state.month + 1);
    const details: Record<string, unknown> = {
      stage: this.currentStage(),
      attribute: this.currentAttribute(),
      path: SectTournamentService.PATH_POSTPONE,
      posted: true,
      dark_card_id: instance.definitionId,
      inserted,
      sanity: this._state.player ? this._state.player.sanity() : 0,
      sanity_delta: toInt(sanityResult.details.delta, 0),
      exposure_applied: SectTournamentService.POSTPONE_EXPOSURE,
      exposure_total: exposureTotal,
      old_deadline_month: oldDeadline,
      deadline_month: newDeadline,
      jiulv_no_draw_month: this._state.month + 1,
      month: this._state.month,
    };
    this._state.recordEvent("sect_tournament_postponed", deepClone(details));
    return StateResult.success(details).withEvent("sect_tournament_postponed", details);
  }

  bribeJudge(tiers = 1): StateResult {
    if (!this.isActive() || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    const tierCount = clampi(tiers, 1, SectTournamentService.BRIBES.length);
    const cost = SectTournamentService.BRIBES[tierCount - 1] ?? 10;
    if (!this._state.player || this._state.player.money() < cost) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
        required: cost,
        available: this._state.player ? this._state.player.money() : 0,
      });
    }
    this._state.player.spendMoney(cost, SectTournamentService.PATH_BRIBE_JUDGE);
    const stage = this.currentStage();
    const values = this._difficulties();
    const beforeDifficulty = values[stage] ?? 0;
    const afterDifficulty = maxi(
      0,
      beforeDifficulty - SectTournamentService.BRIBE_DIFFICULTY_STEP * tierCount,
    );
    values[stage] = afterDifficulty;
    this._state.setFlag(SectTournamentService.FLAG_DIFFICULTIES, values);
    this._state.setFlag(
      SectTournamentService.FLAG_BRIBE_COUNT,
      toInt(this._state.getFlag(SectTournamentService.FLAG_BRIBE_COUNT, 0), 0) + 1,
    );
    this._state.flow.setFactionNextAudit(SectTournamentService.FACTION_ID, this._state.month + 1);
    this._state.flow.setFactionNextAuditKind(SectTournamentService.FACTION_ID, "account_audit");
    const details: Record<string, unknown> = {
      stage,
      attribute: this.currentAttribute(),
      path: SectTournamentService.PATH_BRIBE_JUDGE,
      tiers: tierCount,
      cost,
      difficulty_before: beforeDifficulty,
      difficulty_after: afterDifficulty,
      audit_month: this._state.month + 1,
      month: this._state.month,
    };
    this._state.recordEvent("sect_tournament_judge_bribed", deepClone(details));
    return StateResult.success(details).withEvent("sect_tournament_judge_bribed", details);
  }

  reportOpponent(): StateResult {
    if (!this.isActive() || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    const reputation = this._state.player ? this._state.player.attribute("reputation") : 0;
    if (reputation < SectTournamentService.REPORT_REPUTATION_REQUIRED) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "reputation_too_low",
        required: SectTournamentService.REPORT_REPUTATION_REQUIRED,
        reputation,
      });
    }
    const chance = clampf(
      50.0 + (reputation - SectTournamentService.REPORT_REPUTATION_REQUIRED) * 10.0,
      5.0,
      100.0,
    );
    const spec: Record<string, unknown> = {
      type: "probability",
      attribute: "reputation",
      difficulty: 0,
      chance_percent: chance,
    };
    const verdict = new CheckExecutor(this._state.ruleConfig).resolve(
      spec,
      { attributes: this._state.player.attributesView() },
      this._state.getRngStream("checks"),
    );
    const passed = Boolean(verdict.passed ?? false);
    const stage = this.currentStage();
    const details: Record<string, unknown> = {
      stage,
      attribute: this.currentAttribute(),
      path: SectTournamentService.PATH_REPORT_OPPONENT,
      passed,
      chance_percent: chance,
      reputation,
      month: this._state.month,
    };
    if (passed) {
      return this._advanceStage(SectTournamentService.PATH_REPORT_OPPONENT, details);
    }
    const deck = this._state.getFactionDeck(SectTournamentService.FACTION_ID);
    if (deck !== null) {
      deck.condition.setStance("hostile");
    }
    details.stance = "hostile";
    this._state.recordEvent("sect_tournament_report_failed", deepClone(details));
    return StateResult.success(details).withEvent("sect_tournament_report_failed", details);
  }

  extractWitness(): StateResult {
    if (!this.isActive() || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "sect_tournament_not_active",
        status: this.status(),
      });
    }
    const segments = this._state.economy ? this._state.economy.witnessSegments() : 0;
    if (segments < SectTournamentService.WITNESS_SEGMENTS_REQUIRED) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_CONTACTS, {
        reason: "witness_required",
        required: SectTournamentService.WITNESS_SEGMENTS_REQUIRED,
        available: segments,
      });
    }
    const spendResult = this._state.economy.settleMonthlyWitness(
      null,
      SectTournamentService.WITNESS_SEGMENTS_REQUIRED,
    );
    const stage = this.currentStage();
    const details: Record<string, unknown> = {
      stage,
      attribute: this.currentAttribute(),
      path: SectTournamentService.PATH_EXTRACT_WITNESS,
      passed: true,
      witness_consumed: SectTournamentService.WITNESS_SEGMENTS_REQUIRED,
      witness_segments: this._state.economy.witnessSegments(),
      spend_ok: spendResult.ok,
      month: this._state.month,
    };
    return this._advanceStage(SectTournamentService.PATH_EXTRACT_WITNESS, details);
  }

  view(): Record<string, unknown> {
    this._refreshDeadline();
    if (this._state === null) {
      return { status: SectTournamentService.STATUS_IDLE };
    }
    return {
      status: this.status(),
      active: this.isActive(),
      completed: this.isCompleted(),
      expired: this.isExpired(),
      started_month: this.startedMonth(),
      deadline_month: this.deadlineMonth(),
      stage_index: this.currentStage(),
      stage_attribute: this.currentAttribute(),
      stage_attributes: [...SectTournamentService.STAGE_ATTRIBUTES],
      difficulties: this._difficulties(),
      check_mode: String(this._state.getFlag(SectTournamentService.FLAG_CHECK_MODE, "threshold")),
      results: this._results(),
      bribe_count: toInt(this._state.getFlag(SectTournamentService.FLAG_BRIBE_COUNT, 0), 0),
    };
  }

  private _playerTier(): number {
    if (this._state === null || !this._state.ranks) return 0;
    let result = 0;
    for (const factionId of ["yiti", SectTournamentService.FACTION_ID, "data_sanctum", "nantianmen"]) {
      result = maxi(result, this._state.ranks.tier(factionId));
    }
    return result;
  }

  private _difficulties(): number[] {
    if (this._state === null) return [...SectTournamentService.DEFAULT_DIFFICULTIES];
    const raw = this._state.getFlag(SectTournamentService.FLAG_DIFFICULTIES, []);
    let values: number[] = [];
    if (Array.isArray(raw) && raw.length >= SectTournamentService.STAGE_ATTRIBUTES.length) {
      values = raw.map((item) => maxi(0, toInt(item, 0)));
    } else {
      values = [...SectTournamentService.DEFAULT_DIFFICULTIES];
    }
    while (values.length < SectTournamentService.STAGE_ATTRIBUTES.length) {
      values.push(SectTournamentService.DEFAULT_DIFFICULTIES[values.length] ?? 8);
    }
    return values;
  }

  private _difficulty(stage: number): number {
    const values = this._difficulties();
    if (stage < 0 || stage >= values.length) return 0;
    return values[stage] ?? 0;
  }

  private _results(): Record<string, unknown>[] {
    if (this._state === null) return [];
    const raw = this._state.getFlag(SectTournamentService.FLAG_RESULTS, []);
    return Array.isArray(raw) ? deepClone(raw as Record<string, unknown>[]) : [];
  }

  private _refreshDeadline(): void {
    if (this._state === null) return;
    if (
      String(this._state.getFlag(SectTournamentService.FLAG_STATUS, SectTournamentService.STATUS_IDLE)) !==
      SectTournamentService.STATUS_ACTIVE
    ) {
      return;
    }
    const deadline = toInt(this._state.getFlag(SectTournamentService.FLAG_DEADLINE_MONTH, 0), 0);
    if (deadline > 0 && this._state.month > deadline) {
      this._state.setFlag(SectTournamentService.FLAG_ACTIVE, false);
      this._state.setFlag(SectTournamentService.FLAG_STATUS, SectTournamentService.STATUS_EXPIRED);
      if (!this._state.getFlag(SectTournamentService.FLAG_EXPIRED_RECORDED, false)) {
        this._state.setFlag(SectTournamentService.FLAG_EXPIRED_RECORDED, true);
        this._state.recordEvent("sect_tournament_expired", {
          month: this._state.month,
          deadline_month: deadline,
          stage_index: this.currentStage(),
          window_months: SectTournamentService.WINDOW_MONTHS,
        });
      }
    }
  }

  private _advanceStage(path: string, details: Record<string, unknown>): StateResult {
    const stage = this.currentStage();
    const results = this._results();
    const entry = deepClone(details);
    entry.finished_stage = stage;
    entry.path = path;
    results.push(entry);
    this._state!.setFlag(SectTournamentService.FLAG_RESULTS, results);
    const nextStage = stage + 1;
    this._state!.setFlag(SectTournamentService.FLAG_STAGE_INDEX, nextStage);
    details.stage_index = nextStage;
    details.completed = nextStage >= SectTournamentService.STAGE_ATTRIBUTES.length;
    this._state!.recordEvent("sect_tournament_stage_passed", {
      stage,
      attribute: details.attribute ?? "",
      path,
      stage_index: nextStage,
      month: this._state!.month,
    });
    if (nextStage >= SectTournamentService.STAGE_ATTRIBUTES.length) {
      this._state!.setFlag(SectTournamentService.FLAG_ACTIVE, false);
      this._state!.setFlag(SectTournamentService.FLAG_STATUS, SectTournamentService.STATUS_COMPLETED);
      const completion: Record<string, unknown> = {
        month: this._state!.month,
        started_month: this.startedMonth(),
        deadline_month: this.deadlineMonth(),
        results: deepClone(results),
      };
      this._state!.recordEvent("sect_tournament_completed", completion);
      return StateResult.success(details).withEvent("sect_tournament_completed", completion);
    }
    return StateResult.success(details).withEvent("sect_tournament_stage_passed", details);
  }

  private _findDarkCardInHand(instanceId: string): CardInstance | null {
    if (this._state === null) return null;
    for (const handId of this._state.hand) {
      if (instanceId.length > 0 && handId !== instanceId) continue;
      const instance = this._state.getInstance(handId);
      if (instance !== null && this._isDarkCard(instance)) {
        return instance;
      }
    }
    return null;
  }

  private _isDarkCard(instance: CardInstance | null): boolean {
    if (instance === null) return false;
    if (this._contentDb !== null) {
      const card = this._contentDb.getCard(instance.definitionId);
      if (card !== null) return card.type === CardType.DARK;
    }
    return instance.definitionId.startsWith("card.dark.");
  }

  private _consumeHandCard(instance: CardInstance | null): void {
    if (this._state === null || instance === null) return;
    this._state.removeFromHand(instance.instanceId);
    instance.state = CardInstance.STATE_DESTROYED;
    instance.zone = CardInstance.ZONE_DESTROYED;
    instance.placementTargetId = "";
  }

  private _insertDarkIntoJiulv(instance: CardInstance | null): boolean {
    if (this._state === null || this._factionDeck === null || instance === null) return false;
    const deck = this._state.getFactionDeck(SectTournamentService.FACTION_ID);
    if (deck === null || deck.collapsed || deck.queue.length === 0) return false;
    const position = floori(deck.queue.length / 2.0);
    const result = this._factionDeck.insert(
      SectTournamentService.FACTION_ID,
      instance.instanceId,
      position,
    );
    if (!result.ok) return false;
    this._state.removeFromHand(instance.instanceId);
    return true;
  }

  private _applyExposure(amount: number, source: string): number {
    if (this._state === null || !this._state.exposure) return 0;
    const service = new ExposureService(this._state, this._state.ruleConfig);
    const exposureView = service.applyFlat(
      amount,
      source,
      SectTournamentService.FACTION_ID,
      "on_commit",
      "faction",
    );
    this._state.recordEvent("exposure_applied", {
      amount,
      total: exposureView.total,
      month_delta: exposureView.monthDelta,
      source_id: source,
      faction_id: SectTournamentService.FACTION_ID,
      timing: "on_commit",
    });
    return exposureView.total;
  }
}
