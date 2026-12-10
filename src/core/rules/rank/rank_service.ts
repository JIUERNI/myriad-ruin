// Source: Myriad_Ruin/src/cards/rules/rank/rank_service.gd

import type { ContentDB } from "../../content/content_db";
import { RankBranchDefinition } from "../../content/rank_branch_definition";
import { RankDefinition } from "../../content/rank_definition";
import { asArray, asDict, maxi, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { ConditionEvaluator } from "../conditions/condition_evaluator";
import { CardErrorCodes } from "../error_codes";

export class RankService {
  static readonly MAX_TIER_INDEX = 3;
  /** 每月自动结案的阶位支线上限 */
  static readonly MAX_AUTO_BRANCHES_PER_MONTH = 2;

  private _state: RunState | null;
  private _content: ContentDB | null;

  constructor(state: RunState | null, content: ContentDB | null = null) {
    this._state = state;
    this._content = content;
  }

  evaluateBranches(): StateResult {
    if (this._state === null || !this._state.ranks || this._content === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const completed: string[] = [];
    for (const branch of this._content.getBranchDefinitions()) {
      if (branch.completion !== RankBranchDefinition.COMPLETION_AUTO) {
        continue;
      }
      if (this._state.ranks.hasBranch(branch.factionId, branch.id)) {
        continue;
      }
      const verdict = new ConditionEvaluator(this._state).matches(branch.condition);
      if (!verdict.ok) {
        continue;
      }
      // 每月最多结 2 条自动支线，避免到某个月一次性把 9 件器物全塞进手牌
      if (completed.length >= RankService.MAX_AUTO_BRANCHES_PER_MONTH) {
        continue;
      }
      this._completeBranch(branch);
      completed.push(branch.id);
    }
    const details = { completed, count: completed.length };
    return StateResult.success(details).withEvent("rank_branches_evaluated", details);
  }

  completeBranch(factionId: string, branchId: string): StateResult {
    if (this._state === null || !this._state.ranks || this._content === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const branch = this._content.getBranchDefinition(branchId);
    if (branch === null || branch.factionId !== factionId) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        branch_id: branchId,
        reason: "branch_missing",
      });
    }
    if (this._state.ranks.hasBranch(factionId, branchId)) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        branch_id: branchId,
        reason: "already_completed",
      });
    }
    if (branch.completion !== RankBranchDefinition.COMPLETION_CLAIM) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        branch_id: branchId,
        reason: "not_claimable",
      });
    }
    const verdict = new ConditionEvaluator(this._state).matches(branch.condition);
    if (!verdict.ok) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        branch_id: branchId,
        reason: verdict.reason || "condition_not_met",
        condition: verdict.details,
      });
    }
    this._completeBranch(branch);
    const details = {
      faction_id: factionId,
      branch_id: branchId,
      completed_branches: this._state.ranks.completedBranches(factionId),
    };
    return StateResult.success(details).withEvent("rank_branch_completed", details);
  }

  completedForTier(factionId: string, tierId: string): number {
    if (this._state === null || !this._state.ranks || this._content === null) {
      return 0;
    }
    let count = 0;
    for (const branchId of this._state.ranks.completedBranchIds(factionId)) {
      const branch = this._content.getBranchDefinition(branchId);
      if (branch !== null && branch.factionId === factionId && branch.tierId === tierId) {
        count += 1;
      }
    }
    return count;
  }

  promote(factionId: string): StateResult {
    if (this._state === null || !this._state.ranks || this._content === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const currentTier = this._state.ranks.tier(factionId);
    if (currentTier >= RankService.MAX_TIER_INDEX) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        reason: "max_tier_reached",
      });
    }
    const tierId = RankDefinition.TIER_IDS[currentTier] ?? "";
    const definition = this._content.getRankDefinition(factionId, tierId);
    if (definition === null) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        reason: "rank_definition_missing",
      });
    }
    const completed = this.completedForTier(factionId, tierId);
    if (completed < definition.requiredBranches) {
      return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        faction_id: factionId,
        required: definition.requiredBranches,
        completed,
      });
    }
    const moneyCost = toInt(definition.upgradeCost.money, 0);
    if (moneyCost > 0) {
      if (!this._state.player || !this._state.player.canAfford(moneyCost)) {
        return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, {
          required: moneyCost,
          available: this._state.player ? this._state.player.money() : 0,
        });
      }
      this._state.player.spendMoney(moneyCost, "rank_promotion");
    }
    const specialCost = toInt(definition.upgradeCost.special_item, 0);
    for (let i = 0; i < maxi(0, specialCost); i++) {
      const itemId = this._state.items ? this._state.items.findSpecial(factionId) : "";
      if (itemId.length === 0) {
        return StateResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
          faction_id: factionId,
          reason: "special_item_missing",
          required: specialCost,
        });
      }
      this._consumeItemCard(itemId);
    }
    const henchmen = toInt(definition.upgradeCost.henchmen, 0);
    const tasks = toInt(definition.upgradeCost.tasks, 0);
    if (henchmen > 0 || tasks > 0) {
      this._state.ranks.addIndustryProgress(factionId, henchmen, tasks);
      if (this._state.industry && this._state.industry.hasIndustry(factionId)) {
        this._state.industry.addProgress(factionId, henchmen, tasks);
      }
    }
    const nextTier = currentTier + 1;
    this._state.ranks.setTier(factionId, nextTier);
    this._state.advanceRevision();
    const details = {
      faction_id: factionId,
      from_tier: currentTier,
      to_tier: nextTier,
      tier_id: RankDefinition.TIER_IDS[nextTier] ?? "",
      money_cost: moneyCost,
      extra_slot_count: this._state.ranks.extraSlotCount(),
      extra_person_hand_limit: this._state.ranks.extraPersonHandLimit(),
    };
    this._state.recordEvent("rank_promoted", details);
    return StateResult.success(details).withEvent("rank_promoted", details);
  }

  onClearance(reason: string): StateResult {
    if (this._state === null || !this._state.ranks) {
      return StateResult.success({ implicated: [] });
    }
    const people = this._state.ranks.guarantors();
    if (people.length === 0) {
      return StateResult.success({ implicated: [] });
    }
    const details = { reason, implicated: [...people] };
    this._state.recordEvent("guarantors_implicated", details);
    return StateResult.success(details).withEvent("guarantors_implicated", details);
  }

  publishInternalIntel(factionIds: readonly unknown[]): void {
    if (this._state === null || !this._state.ranks) {
      return;
    }
    for (const raw of factionIds) {
      const factionId = String(raw);
      if (!this._state.ranks.hasInternalIntel(factionId)) {
        continue;
      }
      this._state.ranks.setInternalEntry(
        factionId,
        `本月内部消息：${factionId} 的账目被人动过。`,
      );
      this._state.recordEvent("rank_internal_intel", {
        month: this._state.month,
        faction_id: factionId,
        entry: this._state.ranks.internalEntry(factionId),
      });
    }
  }

  view(): Record<string, unknown> {
    return this._state !== null && this._state.ranks ? this._state.ranks.view() : {};
  }

  private _completeBranch(branch: RankBranchDefinition): void {
    if (this._state === null) {
      return;
    }
    this._state.ranks.addBranch(branch.factionId, branch.id);
    this._applyRewards(branch);
    const details = {
      faction_id: branch.factionId,
      branch_id: branch.id,
      tier_id: branch.tierId,
      month: this._state.month,
    };
    this._state.recordEvent("rank_branch_completed", details);
  }

  private _applyRewards(branch: RankBranchDefinition): void {
    if (this._state === null) {
      return;
    }
    const rewards = branch.rewards;
    if ("money" in rewards && this._state.player) {
      this._state.player.earnMoney(toInt(rewards.money, 0), "rank_branch");
    }
    if ("power" in rewards) {
      const power = asDict(rewards.power);
      const factionId = String(power.faction_id ?? branch.factionId);
      const deck = this._state.getFactionDeck(factionId);
      if (deck !== null) {
        deck.condition.applyPower(toInt(power.amount, 0), "rank_branch", this._state.month);
      }
    }
    if ("permissions" in rewards) {
      for (const rawPermission of asArray(rewards.permissions)) {
        this._state.ranks.setPermission(branch.factionId, String(rawPermission));
      }
    }
    if ("special_item" in rewards) {
      this._grantItem(String(rewards.special_item ?? ""), branch.factionId);
    }
    if ("industry" in rewards) {
      const industryId = String(rewards.industry ?? "");
      if (industryId.length > 0 && this._state.industry) {
        this._state.industry.establish(branch.factionId, industryId);
      }
    }
    if ("dragon_tamed" in rewards && this._state.endgame) {
      this._state.endgame.setDragonTamed(rewards.dragon_tamed === true);
    }
    if ("truth_exposed" in rewards && this._state.endgame) {
      this._state.endgame.markTruthExposed();
    }
    if ("evidence" in rewards) {
      for (const rawEvidence of asArray(rewards.evidence)) {
        this._state.collectEvidence(String(rawEvidence), "rank_branch", {
          branch_id: branch.id,
        });
      }
    }
    if ("flags" in rewards) {
      const flags = asDict(rewards.flags);
      for (const [key, val] of Object.entries(flags)) {
        this._state.setFlag(key, val);
      }
    }
  }

  private _grantItem(definitionId: string, factionId: string): void {
    if (definitionId.length === 0 || this._content === null || this._state === null) {
      return;
    }
    const definition = this._content.getCard(definitionId);
    if (definition === null) {
      return;
    }
    const instance = CardInstance.create(
      this._state.allocateInstanceId(),
      definitionId,
      RunState.OWNER_PLAYER,
      this._state.month,
      "rank_branch",
    );
    this._state.addInstance(instance);
    this._state.addToHand(instance.instanceId);
    instance.zone = CardInstance.ZONE_HAND;
    instance.state = CardInstance.STATE_IDLE;
    if (this._state.items) {
      this._state.items.add(instance.instanceId, definitionId, definition.subtype, factionId);
    }
    this._state.recordEvent("hand_card_added", {
      instance_id: instance.instanceId,
      reason: "rank_branch",
    });
  }

  private _consumeItemCard(instanceId: string): void {
    if (this._state === null) {
      return;
    }
    if (this._state.items) {
      this._state.items.consume(instanceId);
    }
    this._state.removeFromHand(instanceId);
    const instance = this._state.getInstance(instanceId);
    if (instance !== null) {
      instance.state = CardInstance.STATE_DESTROYED;
      instance.zone = CardInstance.ZONE_DESTROYED;
      instance.placementTargetId = "";
    }
  }
}
