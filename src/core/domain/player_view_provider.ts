// Source: Myriad_Ruin/src/domain/player_view_provider.gd

import { t } from "../../i18n";
import type { CardSystem } from "../card_system";
import { TargetKind } from "../content/card_context_enum";
import type { CardDefinition } from "../content/card_definition";
import { RankDefinition } from "../content/rank_definition";
import { RuleConfig } from "../content/rule_config";
import { asArray, asDict, deepClone, isEqualApprox, isPlainObject, roundi, toFloat, toInt } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import { MonthlyObjectiveService } from "../rules/month_flow/monthly_objective_service";
import { PersonQuestService } from "../rules/person/person_quest_service";
import { StageService } from "../rules/stage/stage_service";
import { SlotVisibility } from "../rules/visibility/slot_visibility";
import { FlawService } from "../rules/vision/flaw_service";
import { CardInstance } from "../state/card_instance";
import { FlowState } from "../state/flow_state";
import { RunState } from "../state/run_state";
import type { CardSnapshot } from "../view/card_snapshot";
import type { FactionDeckView } from "../view/faction_deck_view";
import { EndingView } from "../view/player/ending_view";
import type { TargetView } from "../view/target_view";
import { VisibilityPolicy } from "../view/visibility_policy";

export class PlayerViewProvider {
  static readonly LOCATION_OWNER_PREFIX = "node.";

  private _cardSystem: CardSystem | null;

  constructor(cardSystem: CardSystem | null = null) {
    this._cardSystem = cardSystem;
  }

  setCardSystem(cardSystem: CardSystem | null): void {
    this._cardSystem = cardSystem;
  }

  mapView(): Record<string, unknown> {
    const result: Record<string, unknown> = {
      revision: 0,
      month: 0,
      phase: "",
      locations: [] as Record<string, unknown>[],
      factions: [] as Record<string, unknown>[],
      hand_count: 0,
      action_budget: 0,
      resources: {},
      exposure: {},
      attributes: {},
      monthly_objective: {},
    };
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return result;
    }

    const snapshot = this._cardSystem.getSnapshot();
    const runState = this._cardSystem.getRunState();
    result.revision = snapshot.revision;
    result.month = snapshot.month;
    result.phase = snapshot.phase;
    result.world_stage = runState !== null ? runState.worldStage : StageService.EARLY;
    result.monthly_objective = MonthlyObjectiveService.evaluate(runState);
    result.sanity_max = runState !== null ? runState.player.sanityMax() : 10;

    const locations = result.locations as Record<string, unknown>[];
    for (const locationId of this._locationIds()) {
      locations.push(this.locationView(locationId, snapshot));
    }

    const factions = result.factions as Record<string, unknown>[];
    for (const deckView of snapshot.factionDecks) {
      const isUnlocked = Boolean(snapshot.unlockedFactions[deckView.factionId]);
      const factionMap: Record<string, unknown> = { unlocked: isUnlocked };
      if (isUnlocked) {
        factionMap.faction_id = deckView.factionId;
        factionMap.pollution = deckView.pollution;
        factionMap.power = deckView.power;
        factionMap.stance = deckView.stance;
        const deckState = this._cardSystem.getFactionDeckState(deckView.factionId);
        factionMap.collapsed = deckState !== null && deckState.collapsed;
        factionMap.pending_dark_count = deckView.pendingDarkCount;
      }
      factions.push(factionMap);
    }

    const hand = this.handView();
    result.hand_count = hand.length;
    let actionableCount = 0;
    for (const card of hand) {
      if (
        String(card.type ?? "") === "action" &&
        String(card.zone ?? "") === CardInstance.ZONE_HAND &&
        String(card.state ?? "") === CardInstance.STATE_IDLE &&
        asArray(card.affordances).includes("place")
      ) {
        actionableCount += 1;
      }
    }
    result.action_budget = actionableCount;
    result.resources = { money: snapshot.money };
    result.money = snapshot.money;
    result.attributes = deepClone(snapshot.attributes);
    result.sanity = runState !== null ? runState.player.sanity() : 0;
    if (runState !== null) {
      const visionData = runState.vision.toDictionary();
      visionData.visible_factions = runState.vision.visibleFactions(runState.month);
      result.vision = visionData;
    } else {
      result.vision = {};
    }
    result.exposure = snapshot.exposure ? deepClone(snapshot.exposure.toDictionary() as unknown as Record<string, unknown>) : {};
    result.interest = this._cardSystem.getInterestView();
    return deepClone(result);
  }

  locationView(
    locationId: string,
    sharedSnapshot: CardSnapshot | null = null,
  ): Record<string, unknown> {
    const prefix = PlayerViewProvider.LOCATION_OWNER_PREFIX;
    const normalizedId = locationId.startsWith(prefix)
      ? locationId.slice(prefix.length)
      : locationId;
    const ownerId = `${prefix}${normalizedId}`;
    const result: Record<string, unknown> = {
      location_id: normalizedId,
      label_key: "",
      unlocked: false,
      slots: [] as Record<string, unknown>[],
    };
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return result;
    }

    const snapshot = sharedSnapshot ?? this._cardSystem.getSnapshot();
    const targetIndex = this._targetViewIndex(snapshot);
    const runState = this._cardSystem.getRunState();
    const patron = runState !== null && runState.vision.isPatron("black_market");
    const intelligence = toInt(snapshot.attributes.intelligence, 0);
    const visibleTargets = SlotVisibility.filterTargets(
      this._cardSystem.getPlacementTargetDefinitions(),
      ownerId,
      normalizedId,
      patron,
      intelligence,
      runState !== null ? runState.month : 0,
    );
    const foundLocation = visibleTargets.length > 0;
    const slots = result.slots as Record<string, unknown>[];
    for (const definition of visibleTargets) {
      const slotIndex = slots.length;
      const targetView = targetIndex[definition.id] ?? null;
      const occupied = targetView !== null ? [...targetView.occupiedBy] : [];
      slots.push({
        target_id: definition.id,
        slot_index: slotIndex,
        label_key: definition.labelKey,
        available: targetView !== null ? targetView.available : false,
        lock_reason:
          targetView !== null ? targetView.lockReason : CardErrorCodes.TARGET_NOT_FOUND,
        occupied_by: occupied,
        resolution_timing: targetView !== null ? targetView.resolutionTiming : "",
        check_text: this._slotCheckText(
          definition.checkSpec,
          definition.requirements,
          snapshot.attributes,
        ),
        reward_text: this._slotRewardText(definition.effectRefs),
      });
    }
    const visible = foundLocation && this._isLocationVisible(normalizedId);
    result.unlocked = visible;
    if (!visible) {
      slots.length = 0;
    }
    // 地图「!」：这一处有能拿人的活（人物卡/结交）→ !；还有被智力挡住的槽 → ?
    result.quest_mark = visible
      ? this._questMark(ownerId, visibleTargets, this._cardSystem.getPlacementTargetDefinitions())
      : "";
    return deepClone(result);
  }

  private _isLocationVisible(locationId: string): boolean {
    if (this._cardSystem === null) {
      return false;
    }
    const runState = this._cardSystem.getRunState();
    if (runState === null) {
      return true;
    }
    return runState.vision.isLocationVisible(locationId);
  }

  factionView(
    factionId: string,
    sharedSnapshot: CardSnapshot | null = null,
  ): Record<string, unknown> {
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return { unlocked: false };
    }
    const snapshot = sharedSnapshot ?? this._cardSystem.getSnapshot();
    if (!snapshot.unlockedFactions[factionId]) {
      return { unlocked: false };
    }

    const deck = this._cardSystem.getFactionDeckView(factionId);
    const runState = this._cardSystem.getRunState();
    let collectedFlaws: string[] = [];
    let allFlaws = false;
    if (runState !== null) {
      collectedFlaws = runState.vision.flaws(factionId);
      allFlaws = runState.vision.hasAllFlaws(factionId);
    }
    let faceUpView = this._faceUpCardView(deck);
    if (snapshot.phase === RunState.PHASE_MONTH_REPORT) {
      faceUpView = {};
    }
    let forecastMasked = false;
    if (Object.keys(faceUpView).length > 0) {
      const rawForecast = String(faceUpView.forecast ?? "");
      const maskedForecast = FlawService.formatForecast(rawForecast, deck.pollution, allFlaws);
      if (maskedForecast !== rawForecast) {
        faceUpView.forecast = maskedForecast;
        forecastMasked = true;
      }
    }
    const darkInsertsUsed = runState !== null ? runState.darkInsertsThisMonth : 0;
    const darkInsertLimit =
      runState !== null && runState.ruleConfig !== null
        ? runState.ruleConfig.darkCardInsertsPerMonth
        : 0;
    const darkInsertMinMonth =
      runState !== null && runState.ruleConfig !== null
        ? runState.ruleConfig.darkCardMinMonth
        : RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH;
    const darkInsertUnlocked = runState !== null && runState.month >= darkInsertMinMonth;
    const faction: Record<string, unknown> = {
      faction_id: factionId,
      unlocked: true,
      collapsed: false,
      power: deck.power,
      pollution: deck.pollution,
      alert: deck.alert,
      stance: deck.stance,
      face_up: faceUpView,
      preview: {},
      insert_bands: [] as string[],
      pending_dark_count: deck.pendingDarkCount,
      pending_shell_count: this._cardSystem.getFactionPendingShellCount(factionId),
      dark_insert_min_month: darkInsertMinMonth,
      dark_insert_unlocked: darkInsertUnlocked,
      dark_inserts_this_month: darkInsertsUsed,
      dark_insert_limit: darkInsertLimit,
      vision_source: "",
      visible_until_month: 0,
      can_maintain: false,
      flaws: FlawService.flawTexts(factionId, collectedFlaws),
      flaw_count: collectedFlaws.length,
      flaw_total: FlawService.FLAW_TOTAL,
      flaw_conclusion: allFlaws ? FlawService.conclusionFor(factionId) : "",
      forecast_masked: forecastMasked,
    };
    if (runState !== null) {
      faction.vision_source = runState.vision.sourceOf(factionId);
      faction.visible_until_month = runState.vision.visibleUntil(factionId);
      faction.can_maintain = factionId !== runState.vision.originFaction();
    }
    const deckState = this._cardSystem.getFactionDeckState(factionId);
    if (deckState !== null) {
      faction.collapsed = deckState.collapsed;
    }
    if (runState !== null) {
      const rankTier = runState.ranks.tier(factionId);
      const tierId = RankDefinition.TIER_IDS[rankTier] ?? "white";
      const rankDefinition = this._cardSystem.getRankDefinition(factionId, tierId);
      faction.rank_tier = rankTier;
      faction.rank_tier_id = tierId;
      faction.rank_name = rankDefinition !== null ? rankDefinition.displayName : tierId;
      faction.rank_branches = runState.ranks.completedBranches(factionId);
      faction.rank_required_branches =
        rankDefinition !== null ? rankDefinition.requiredBranches : 0;
      faction.can_suppress = runState.ranks.canSuppress(factionId);
      faction.has_internal_intel = runState.ranks.hasInternalIntel(factionId);
      const rankBranchView = this._cardSystem.getRankBranchView(factionId);
      faction.rank_completed_current = toInt(rankBranchView.completed, 0);
      faction.rank_required_current = toInt(rankBranchView.required, 0);
      faction.rank_branches_current = deepClone(asArray(rankBranchView.branches));
      faction.rank_promote_cost = deepClone(asDict(rankBranchView.promote_cost));
      faction.can_promote = Boolean(rankBranchView.can_promote);
      faction.max_tier_reached = Boolean(rankBranchView.max_tier_reached);
      faction.claim_branch_id = String(rankBranchView.claim_branch_id ?? "");
      faction.can_complete_branch = Boolean(rankBranchView.can_complete_branch);

      const personnel = runState.persons.assignedTo(factionId);
      faction.personnel = [...personnel];
      faction.person_count = personnel.length;
      let questPersonId = "";
      for (const personId of personnel) {
        const entry = runState.persons.entry(personId);
        if (toInt(entry.quest_stage, 0) < PersonQuestService.MAX_STAGE) {
          questPersonId = personId;
          break;
        }
      }
      faction.person_quest_person_id = questPersonId;
      faction.can_advance_person_quest = questPersonId.length > 0;
      faction.person_quest_progress = personnel.map((personId) => {
        const entry = runState.persons.entry(personId);
        return {
          person_id: personId,
          stage: toInt(entry.quest_stage, 0),
          path_index: toInt(entry.selected_path, -1),
          alive: entry.alive === true,
          paths: runState.persons.pathStages(personId),
        };
      });
      faction.industry = runState.industry.industry(factionId);
    }

    const rivalMap: Record<string, string> = {
      yiti: "jiulv",
      jiulv: "yiti",
      data_sanctum: "nantianmen",
      nantianmen: "data_sanctum",
    };
    const contestTarget = rivalMap[factionId] ?? "";
    faction.contest_target_id = contestTarget;
    faction.actions = this._cardSystem.getFactionActionView(factionId, contestTarget);
    const sanctumView = this._cardSystem.getSanctumView();
    faction.sanctum = deepClone(sanctumView);
    faction.sanctum_contract_unlocked =
      runState !== null && runState.ranks.hasPermission("data_sanctum", "sanctum_contract");
    if (runState !== null && runState.ruleConfig !== null) {
      faction.witness_urgent_price = runState.ruleConfig.witnessUrgentPrice;
      faction.witness_market_price = runState.ruleConfig.witnessMarketPrice;
      faction.witness_hand_limit = runState.ruleConfig.witnessHandLimit;
    }
    const nonAttack = this._cardSystem.getNonAttackView();
    if (Object.keys(nonAttack).length > 0) {
      faction.non_attack_threshold = toInt(nonAttack.threshold, 90);
      faction.non_attack_score = toInt(nonAttack.score, 0);
      // 已投入的明细：暗牌 / 人物 / 器物（2026-12-11）
      const invested = (nonAttack.non_attack ?? {}) as Record<string, unknown>;
      faction.non_attack_invested = {
        dark: toInt(invested.invested_dark, 0),
        person: toInt(invested.invested_person, 0),
        item: toInt(invested.invested_item, 0),
      };
      faction.can_declare_non_attack =
        factionId === "nantianmen" && Boolean(nonAttack.can_declare);
    }
    const relations: Record<string, unknown>[] = [];
    if (runState !== null) {
      const otherIds: string[] = [];
      for (const [rawId, val] of Object.entries(snapshot.unlockedFactions)) {
        if (rawId !== factionId && val) {
          otherIds.push(rawId);
        }
      }
      otherIds.sort();
      for (const otherId of otherIds) {
        const value = runState.flow.factionRelation(factionId, otherId);
        if (value !== 0) {
          relations.push({ faction_id: otherId, value });
        }
      }
    }
    let powerChanges: Record<string, unknown>[] = [];
    if (runState !== null) {
      const allEvents = runState.eventLog.getEvents();
      for (const event of allEvents) {
        if (String(event.kind ?? "") !== "faction_power_changed") {
          continue;
        }
        if (String(event.faction_id ?? "") !== factionId) {
          continue;
        }
        powerChanges.push({
          month: toInt(event.month, 0),
          reason: String(event.reason ?? ""),
          delta: toInt(event.delta, 0),
          from: toInt(event.from, 0),
          to: toInt(event.to, 0),
        });
      }
      if (powerChanges.length > 3) {
        powerChanges = powerChanges.slice(powerChanges.length - 3);
      }
    }
    faction.power_changes = powerChanges;
    faction.relations = relations;

    const previewValue = this._cardSystem.getRunFlag(`faction_next_month_preview:${factionId}`, {});
    if (isPlainObject(previewValue)) {
      const previewData = deepClone(previewValue);
      if ("forecast" in previewData) {
        const rawForecast = String(previewData.forecast ?? "");
        const maskedPreview = FlawService.formatForecast(rawForecast, deck.pollution, allFlaws);
        if (maskedPreview !== rawForecast) {
          forecastMasked = true;
        }
        previewData.forecast = maskedPreview;
      }
      faction.preview = previewData;
    }
    faction.forecast_masked = forecastMasked;
    const insertBands = faction.insert_bands as string[];
    for (const positionView of this._cardSystem.getFactionInsertPositions(factionId)) {
      const band = positionView.band === "mid" ? "middle" : positionView.band;
      const darkBandValidation = this._cardSystem.validateDarkInsertBand(
        factionId,
        positionView.position,
      );
      if (positionView.allowed && darkBandValidation.ok && !insertBands.includes(band)) {
        insertBands.push(band);
      }
    }
    return deepClone(faction);
  }

  monthView(): Record<string, unknown> {
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return {
        month: 0,
        phase: "",
        can_end: false,
        event_pending: false,
        events: [],
        face_up_interventions: [],
        report: {},
        summary: {},
        ending: "",
        ending_view: {},
        world_will: { active: false, deadline_month: 0 },
        run_ended: false,
        interest: {
          active: false,
          amount: 0,
          issued_month: 0,
          due_month: 0,
          last_issued_month: -1,
          paid_count: 0,
          overdue_count: 0,
          months_left: 0,
        },
      };
    }
    const snapshot = this._cardSystem.getSnapshot();
    const status = this._cardSystem.getMonthFlowStatus();
    const report = this._cardSystem.getMonthSummary();
    const worldWill = this._cardSystem.getWorldWill();
    const endingId = String(report.ending ?? "");
    let endingView: EndingView | null = null;
    if (endingId.length > 0) {
      endingView = EndingView.fromDefinition(this._cardSystem.getEndingDefinition(endingId));
    }
    return deepClone({
      month: snapshot.month,
      phase: snapshot.phase,
      can_end: Boolean(status.batches_complete) && snapshot.phase === RunState.PHASE_PLACEMENT,
      event_pending: Boolean(report.event_pending),
      events: deepClone(asArray(report.pending_events)),
      face_up_interventions: deepClone(asArray(report.face_up_interventions)),
      report: deepClone(report),
      summary: deepClone(asDict(report.summary)),
      ending: endingId,
      ending_view: endingView !== null ? endingView.toViewData() : {},
      world_will: worldWill,
      run_ended: Boolean(this._cardSystem.getRunFlag(FlowState.KEY_RUN_ENDED, false)),
      interest: this._cardSystem.getInterestView(),
      evidence: this._cardSystem.getEvidenceView(),
    });
  }

  handView(): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return result;
    }
    for (const cardViewData of this._cardSystem.getHandView()) {
      result.push(deepClone(cardViewData.toDictionary() as unknown as Record<string, unknown>));
    }
    return result;
  }

  eventLogView(month: number): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (this._cardSystem === null || !this._cardSystem.isRunStarted()) {
      return result;
    }
    const state = this._cardSystem.getRunState();
    for (const event of this._cardSystem.getEventLogEvents()) {
      if (month > 0 && toInt(event.month, -1) !== month) {
        continue;
      }
      const projected = VisibilityPolicy.publicEvent(event, state);
      if (Object.keys(projected).length > 0) {
        result.push(projected);
      }
    }
    return deepClone(result);
  }

  private _locationIds(): string[] {
    const result: string[] = [];
    if (this._cardSystem === null) {
      return result;
    }
    const prefix = PlayerViewProvider.LOCATION_OWNER_PREFIX;
    for (const definition of this._cardSystem.getPlacementTargetDefinitions()) {
      if (definition.kind !== TargetKind.SLOT || !definition.ownerId.startsWith(prefix)) {
        continue;
      }
      const locationId = definition.ownerId.slice(prefix.length);
      if (!result.includes(locationId)) {
        result.push(locationId);
      }
    }
    return result;
  }

  private _targetViewIndex(snapshot: CardSnapshot): Record<string, TargetView> {
    const result: Record<string, TargetView> = {};
    for (const targetView of snapshot.targets) {
      result[targetView.targetId] = targetView;
    }
    return result;
  }

  private _slotCheckText(
    checkSpec: Record<string, unknown>,
    requirements: Record<string, unknown>,
    attributes: Record<string, unknown> = {},
  ): string {
    const parts: string[] = [];
    if (Object.keys(checkSpec).length > 0) {
      const checkType = String(checkSpec.type ?? "");
      if (checkType === "threshold") {
        const attributeId = String(checkSpec.attribute ?? "");
        const attribute = this._attributeDisplayName(attributeId);
        let text = t('检定：%s≥%d', attribute, toInt(checkSpec.difficulty, 0));
        if (attributeId in attributes) {
          text += t('（当前 %d）', toInt(attributes[attributeId], 0));
        }
        parts.push(text);
      } else if (checkType === "probability") {
        parts.push(t('成功率：%d%', toInt(checkSpec.chance_percent, 0)));
      }
    }
    const resource = String(requirements.resource ?? "");
    if (resource === "money") {
      parts.push(t('查验：钱≥%d', toInt(requirements.min, 0)));
    }
    if ("attribute" in requirements) {
      parts.push(
        t('门槛：%s≥%d', this._attributeDisplayName(String(requirements.attribute ?? "")), toInt(requirements.min, 0)),
      );
    }
    const intervalValue = requirements.month_interval;
    if (isPlainObject(intervalValue) && Object.keys(intervalValue).length > 0) {
      parts.push(t('每隔%d月可用', toInt(intervalValue.interval, 1)));
    }
    const limitValue = requirements.hand_type_limit;
    if (isPlainObject(limitValue) && Object.keys(limitValue).length > 0) {
      const handType = String(limitValue.hand_type ?? "");
      parts.push(
        handType === "dark"
          ? t('暗牌不超过%d张', toInt(limitValue.limit, 0))
          : t('行动牌不超过%d张', toInt(limitValue.limit, 0)),
      );
    }
    return parts.length > 0 ? parts.join(t('；')) : t('无需检定');
  }

  private _slotRewardText(effectRefs: string[]): string {
    const groups: Record<string, string[]> = { success: [], failure: [], always: [] };
    for (const effectId of effectRefs) {
      const effect = this._cardSystem !== null ? this._cardSystem.getEffect(effectId) : {};
      if (Object.keys(effect).length === 0) {
        continue;
      }
      let when = String(effect.when ?? "always");
      if (!(when in groups)) {
        when = "always";
      }
      const summary = this._effectSummary(effect);
      if (summary.length > 0) {
        groups[when]!.push(summary);
      }
    }
    const parts: string[] = [];
    for (const when of ["success", "failure", "always"]) {
      const summaries = groups[when]!;
      if (summaries.length === 0) {
        continue;
      }
      const prefix =
        when === "success" ? "成功：" : when === "failure" ? "失败：" : "触发时：";
      parts.push(prefix + summaries.join("、"));
    }
    return parts.length > 0 ? parts.join("；") : "暂无效果";
  }

  private _effectSummary(effect: Record<string, unknown>): string {
    const params = asDict(effect.params);
    const effectType = String(effect.type ?? "");
    const amount = toInt(params.amount, 0);
    switch (effectType) {
      case "money": {
        const op = String(params.op ?? "add");
        if (op === "multiply") {
          const factor = toFloat(params.factor, 1.0);
          if (Math.abs(factor) < 1e-6) {
            return "钱归零";
          }
          const rounded = roundi(factor);
          const factorText = isEqualApprox(factor, rounded) ? String(rounded) : String(factor);
          return `钱×${factorText}`;
        }
        return `钱${amount >= 0 ? "+" : ""}${amount}`;
      }
      case "clue":
        return String(params.op ?? "") === "false_info" ? "获得假情报" : `线索+${amount}`;
      case "attribute":
        return `${this._attributeDisplayName(String(params.attribute ?? ""))}${amount >= 0 ? "+" : ""}${amount}`;
      case "exposure":
        return `暴露${amount >= 0 ? "+" : ""}${amount}`;
      case "unlock":
        return `解锁${this._factionDisplayName(String(params.faction_id ?? ""))}`;
      case "person":
        return "获得人物";
      case "dark_card":
        return "获得暗牌";
      case "faction_stance":
        return "查立场";
      case "contact":
        return "获得人脉";
      default:
        return "效果";
    }
  }

  private _attributeDisplayName(attribute: string): string {
    const names: Record<string, string> = {
      physique: "体魄",
      intelligence: "智力",
      immortal_art: "仙术",
      reputation: "声望",
    };
    return names[attribute] ?? attribute;
  }

  private _factionDisplayName(factionId: string): string {
    const names: Record<string, string> = {
      yiti: "义体坊",
      jiulv: "旧律山门",
      data_sanctum: "数据圣所",
      nantianmen: "南天门",
    };
    return names[factionId] ?? factionId;
  }

  private _faceUpCardView(deck: FactionDeckView): Record<string, unknown> {
    if (deck.faceUpCardId.length === 0 || this._cardSystem === null) {
      return {};
    }
    const cardView = this._cardSystem.getCardDefinitionView(deck.faceUpCardId);
    const view: Record<string, unknown> = deepClone(
      cardView.toDictionary() as unknown as Record<string, unknown>,
    );
    view.type = deck.faceUpType;
    view.subtype = deck.faceUpSubtype;
    view.tags = [...deck.faceUpTags];
    view.display_name = deck.faceUpDisplayName;
    view.display_text = deck.faceUpDisplayText;
    view.effect_text = deck.faceUpEffectText;
    const definition = this._cardSystem.getCardDefinition(deck.faceUpCardId);
    let forecastText = "";
    if (definition !== null) {
      forecastText = String(definition.metadata.forecast ?? "");
    }
    view.forecast = forecastText;
    const defaultRefs = this._faceUpEffectRefs(definition, "next_month_effects");
    const interventionRefs = this._faceUpEffectRefs(definition, "intervention_effects");
    view.default_effect_refs = defaultRefs;
    view.intervention_effect_refs = interventionRefs;
    view.default_effect_text = this._effectRefsText(defaultRefs);
    view.intervention_effect_text = this._effectRefsText(interventionRefs);
    view.face_up = true;
    return deepClone(view);
  }

  private _faceUpEffectRefs(definition: CardDefinition | null, key: string): string[] {
    const result: string[] = [];
    if (definition === null) {
      return result;
    }
    const rawRefs = definition.typeProfile[key];
    if (!Array.isArray(rawRefs)) {
      return result;
    }
    for (const rawRef of rawRefs) {
      if (typeof rawRef === "string" && rawRef.length > 0) {
        result.push(rawRef);
      }
    }
    return result;
  }

  private _effectRefsText(effectRefs: string[]): string {
    if (this._cardSystem === null) return "";
    const parts: string[] = [];
    for (const rawRef of effectRefs) {
      const effect = this._cardSystem.getEffect(rawRef);
      const text = String(effect.display_text ?? "");
      if (text.length > 0) {
        parts.push(text);
      }
    }
    return parts.join("；");
  }

  /** 有人在等你（人物）→ '!'；还有没揭开的槽 → '?'；都没有 → ''。 */
  private _questMark(
    ownerId: string,
    visibleTargets: readonly { effectRefs: readonly string[]; subId?: string; id: string }[],
    allTargets: readonly { ownerId: string; kind: unknown }[],
  ): string {
    const personSlotHints = ["befriend", "consort", "henchman"];
    const grantsPerson = (t: { effectRefs: readonly string[]; subId?: string; id: string }): boolean => {
      if (personSlotHints.some((hint) => t.id.includes(hint))) return true;
      return false;
    };
    if (visibleTargets.some(grantsPerson)) return "!";
    const total = allTargets.filter((t) => t.ownerId === ownerId).length;
    return total > visibleTargets.length ? "?" : "";
  }
}
