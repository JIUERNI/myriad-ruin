// Source: Myriad_Ruin/src/cards/view/player/faction_view.gd

import { asArray, asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class FactionView extends PlayerView {
  unlocked = false;
  factionId = "";
  collapsed = false;
  power = 50;
  pollution = 0;
  alert = 0;
  stance = "";
  faceUp: Record<string, unknown> = {};
  preview: Record<string, unknown> = {};
  insertBands: string[] = [];
  pendingDarkCount = 0;
  pendingShellCount = 0;
  darkInsertMinMonth = 4;
  darkInsertUnlocked = true;
  powerChanges: Record<string, unknown>[] = [];
  darkInsertsThisMonth = 0;
  darkInsertLimit = 0;
  visionSource = "";
  visibleUntilMonth = 0;
  canMaintain = false;
  rankTier = 0;
  rankTierId = "white";
  rankName = "";
  rankBranches = 0;
  rankRequiredBranches = 0;
  canSuppress = false;
  hasInternalIntel = false;
  rankCompletedCurrent = 0;
  rankRequiredCurrent = 0;
  rankBranchesCurrent: Record<string, unknown>[] = [];
  rankPromoteCost: Record<string, unknown> = {};
  canPromote = false;
  maxTierReached = false;
  claimBranchId = "";
  canCompleteBranch = false;
  personnel: string[] = [];
  personCount = 0;
  personQuestPersonId = "";
  canAdvancePersonQuest = false;
  /** 派驻人物各自的支线进度：{ person_id, stage, path_index, alive } */
  personQuestProgress: Record<string, unknown>[] = [];
  industry: Record<string, unknown> = {};
  contestTargetId = "";
  actions: Record<string, unknown> = {};
  sanctum: Record<string, unknown> = {};
  sanctumContractUnlocked = false;
  witnessUrgentPrice = 5;
  witnessMarketPrice = 3;
  witnessHandLimit = 5;
  relations: Record<string, unknown>[] = [];
  canDeclareNonAttack = false;
  nonAttackThreshold = 90;
  nonAttackScore = 0;
  flaws: string[] = [];
  flawCount = 0;
  flawTotal = 3;
  flawConclusion = "";
  forecastMasked = false;

  constructor() {
    super(ViewRequest.FACTION);
  }

  static fromData(data: Record<string, unknown>): FactionView {
    const view = new FactionView();
    view.unlocked = Boolean(data.unlocked ?? false);
    if (!view.unlocked) {
      return view;
    }
    view.factionId = String(data.faction_id ?? "");
    view.collapsed = Boolean(data.collapsed ?? false);
    view.power = toInt(data.power, 50);
    view.pollution = toInt(data.pollution, 0);
    view.alert = toInt(data.alert, 0);
    view.stance = String(data.stance ?? "");
    view.faceUp = deepClone(asDict(data.face_up));
    view.preview = deepClone(asDict(data.preview));
    for (const band of asArray(data.insert_bands)) {
      view.insertBands.push(String(band));
    }
    view.pendingDarkCount = toInt(data.pending_dark_count, 0);
    view.pendingShellCount = toInt(data.pending_shell_count, 0);
    view.darkInsertMinMonth = toInt(data.dark_insert_min_month, 4);
    view.darkInsertUnlocked = Boolean(data.dark_insert_unlocked ?? true);
    for (const rawChange of asArray(data.power_changes)) {
      if (isPlainObject(rawChange)) {
        view.powerChanges.push(deepClone(rawChange));
      }
    }
    view.darkInsertsThisMonth = toInt(data.dark_inserts_this_month, 0);
    view.darkInsertLimit = toInt(data.dark_insert_limit, 0);
    view.visionSource = String(data.vision_source ?? "");
    view.visibleUntilMonth = toInt(data.visible_until_month, 0);
    view.canMaintain = Boolean(data.can_maintain ?? false);
    view.rankTier = toInt(data.rank_tier, 0);
    view.rankTierId = String(data.rank_tier_id ?? "white");
    view.rankName = String(data.rank_name ?? "");
    view.rankBranches = toInt(data.rank_branches, 0);
    view.rankRequiredBranches = toInt(data.rank_required_branches, 0);
    view.canSuppress = Boolean(data.can_suppress ?? false);
    view.hasInternalIntel = Boolean(data.has_internal_intel ?? false);
    view.rankCompletedCurrent = toInt(data.rank_completed_current, 0);
    view.rankRequiredCurrent = toInt(data.rank_required_current, 0);
    for (const rawBranch of asArray(data.rank_branches_current)) {
      if (isPlainObject(rawBranch)) {
        view.rankBranchesCurrent.push(deepClone(rawBranch));
      }
    }
    view.rankPromoteCost = deepClone(asDict(data.rank_promote_cost));
    view.canPromote = Boolean(data.can_promote ?? false);
    view.maxTierReached = Boolean(data.max_tier_reached ?? false);
    view.claimBranchId = String(data.claim_branch_id ?? "");
    view.canCompleteBranch = Boolean(data.can_complete_branch ?? false);
    for (const rawPerson of asArray(data.personnel)) {
      view.personnel.push(String(rawPerson));
    }
    view.personCount = toInt(data.person_count, view.personnel.length);
    view.personQuestPersonId = String(data.person_quest_person_id ?? "");
    view.canAdvancePersonQuest = Boolean(data.can_advance_person_quest ?? false);
    for (const rawProgress of asArray(data.person_quest_progress)) {
      if (isPlainObject(rawProgress)) {
        view.personQuestProgress.push(deepClone(rawProgress));
      }
    }
    view.industry = deepClone(asDict(data.industry));
    view.contestTargetId = String(data.contest_target_id ?? "");
    view.actions = deepClone(asDict(data.actions));
    view.sanctum = deepClone(asDict(data.sanctum));
    view.sanctumContractUnlocked = Boolean(data.sanctum_contract_unlocked ?? false);
    view.witnessUrgentPrice = toInt(data.witness_urgent_price, 5);
    view.witnessMarketPrice = toInt(data.witness_market_price, 3);
    view.witnessHandLimit = toInt(data.witness_hand_limit, 5);
    for (const rawRelation of asArray(data.relations)) {
      if (isPlainObject(rawRelation)) {
        view.relations.push(deepClone(rawRelation));
      }
    }
    view.canDeclareNonAttack = Boolean(data.can_declare_non_attack ?? false);
    view.nonAttackThreshold = toInt(data.non_attack_threshold, 90);
    view.nonAttackScore = toInt(data.non_attack_score, 0);
    for (const rawFlaw of asArray(data.flaws)) {
      view.flaws.push(String(rawFlaw));
    }
    view.flawCount = toInt(data.flaw_count, view.flaws.length);
    view.flawTotal = toInt(data.flaw_total, 3);
    view.flawConclusion = String(data.flaw_conclusion ?? "");
    view.forecastMasked = Boolean(data.forecast_masked ?? false);
    return view;
  }

  override toViewData(): Record<string, unknown> {
    if (!this.unlocked) {
      return { unlocked: false };
    }
    return deepClone({
      unlocked: true,
      faction_id: this.factionId,
      collapsed: this.collapsed,
      power: this.power,
      pollution: this.pollution,
      alert: this.alert,
      stance: this.stance,
      face_up: deepClone(this.faceUp),
      preview: deepClone(this.preview),
      insert_bands: PlayerView.untyped(this.insertBands),
      pending_dark_count: this.pendingDarkCount,
      pending_shell_count: this.pendingShellCount,
      dark_insert_min_month: this.darkInsertMinMonth,
      dark_insert_unlocked: this.darkInsertUnlocked,
      power_changes: deepClone(this.powerChanges),
      dark_inserts_this_month: this.darkInsertsThisMonth,
      dark_insert_limit: this.darkInsertLimit,
      vision_source: this.visionSource,
      visible_until_month: this.visibleUntilMonth,
      can_maintain: this.canMaintain,
      rank_tier: this.rankTier,
      rank_tier_id: this.rankTierId,
      rank_name: this.rankName,
      rank_branches: this.rankBranches,
      rank_required_branches: this.rankRequiredBranches,
      can_suppress: this.canSuppress,
      has_internal_intel: this.hasInternalIntel,
      rank_completed_current: this.rankCompletedCurrent,
      rank_required_current: this.rankRequiredCurrent,
      rank_branches_current: deepClone(this.rankBranchesCurrent),
      rank_promote_cost: deepClone(this.rankPromoteCost),
      can_promote: this.canPromote,
      max_tier_reached: this.maxTierReached,
      claim_branch_id: this.claimBranchId,
      can_complete_branch: this.canCompleteBranch,
      personnel: PlayerView.untyped(this.personnel),
      person_count: this.personCount,
      person_quest_person_id: this.personQuestPersonId,
      can_advance_person_quest: this.canAdvancePersonQuest,
      person_quest_progress: PlayerView.untyped(this.personQuestProgress),
      industry: deepClone(this.industry),
      contest_target_id: this.contestTargetId,
      actions: deepClone(this.actions),
      sanctum: deepClone(this.sanctum),
      sanctum_contract_unlocked: this.sanctumContractUnlocked,
      witness_urgent_price: this.witnessUrgentPrice,
      witness_market_price: this.witnessMarketPrice,
      witness_hand_limit: this.witnessHandLimit,
      relations: deepClone(this.relations),
      can_declare_non_attack: this.canDeclareNonAttack,
      non_attack_threshold: this.nonAttackThreshold,
      non_attack_score: this.nonAttackScore,
      flaws: PlayerView.untyped(this.flaws),
      flaw_count: this.flawCount,
      flaw_total: this.flawTotal,
      flaw_conclusion: this.flawConclusion,
      forecast_masked: this.forecastMasked,
    });
  }

  override toDictionary(): Record<string, unknown> {
    return this.toViewData();
  }
}
