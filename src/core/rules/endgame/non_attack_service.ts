// Source: Myriad_Ruin/src/cards/rules/endgame/non_attack_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { RankDefinition } from "../../content/rank_definition";
import { RuleConfig } from "../../content/rule_config";
import { deepClone, maxi, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { EndgameState } from "../../state/endgame_state";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";

export class NonAttackService {
  static readonly ENDING_TRIM_ENTITY = "ending.trim_entity";
  static readonly ENDING_AGENT_DEATH = "ending.agent_death";
  static readonly TARGET_FACTION_ID = "nantianmen";
  static readonly CONTESTED_FACTION_IDS: readonly string[] = [
    "yiti",
    "jiulv",
    "data_sanctum",
  ];

  private _state: RunState | null;
  private _content: ContentDB | null;
  private _rules: RuleConfig | null;

  constructor(
    state: RunState | null,
    content: ContentDB | null = null,
    rules: RuleConfig | null = null,
  ) {
    this._state = state;
    this._content = content;
    this._rules = rules;
  }

  private _resolvedRules(): RuleConfig {
    if (this._rules !== null) {
      return this._rules;
    }
    if (this._state !== null && this._state.ruleConfig !== null) {
      return this._state.ruleConfig;
    }
    return new RuleConfig();
  }

  canDeclare(): ValidationResult {
    if (this._state === null || !this._state.endgame || !this._state.ranks) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (this._state.endgame.resolved()) {
      return ValidationResult.failure(CardErrorCodes.NON_ATTACK_ALREADY_DECLARED, {
        reason: "resolved",
      });
    }
    if (this._state.endgame.declared()) {
      return ValidationResult.failure(CardErrorCodes.NON_ATTACK_ALREADY_DECLARED, {
        reason: "declared",
      });
    }
    if (!this._topRankReached()) {
      return ValidationResult.failure(CardErrorCodes.RANK_REQUIREMENT_NOT_MET, {
        required: RankDefinition.MAX_TIER_INDEX,
        factions: [...NonAttackService.CONTESTED_FACTION_IDS],
      });
    }
    const target = this._state.getFactionDeck(NonAttackService.TARGET_FACTION_ID);
    if (target === null || target.collapsed) {
      return ValidationResult.failure(CardErrorCodes.NON_ATTACK_TARGET_UNAVAILABLE, {
        faction_id: NonAttackService.TARGET_FACTION_ID,
      });
    }
    return ValidationResult.success();
  }

  calculateThreshold(): number {
    const rules = this._resolvedRules();
    let threshold = rules.nonAttackBaseThreshold;
    if (this._allContestedCollapsed() || this._targetPower() <= 0) {
      threshold = rules.nonAttackAllCollapsedThreshold;
    }
    if (this._state !== null && this._state.endgame && this._state.endgame.dragonTamed()) {
      threshold -= rules.nonAttackDragonReduction;
    }
    return maxi(0, threshold);
  }

  attackScore(): number {
    if (this._state === null || !this._state.endgame) {
      return 0;
    }
    return this._state.endgame.attackScore(this._resolvedRules());
  }

  declareAndResolve(commitHandCards: boolean): StateResult {
    const verdict = this.canDeclare();
    if (!verdict.ok || this._state === null) {
      return StateResult.failure(verdict.code, verdict.details);
    }
    const endgame = this._state.endgame;
    let committed: { dark: number; person: number; item: number; instance_ids: string[] } = {
      dark: 0,
      person: 0,
      item: 0,
      instance_ids: [],
    };
    if (commitHandCards) {
      committed = this._commitHandCards(endgame);
    }
    const threshold = this.calculateThreshold();
    const score = this.attackScore();
    const zeroPower = this._targetPower() <= 0;
    const passed = zeroPower || score >= threshold;
    endgame.markDeclared();
    let ending = NonAttackService.ENDING_AGENT_DEATH;
    if (passed) {
      this._collapseTarget();
      ending = NonAttackService.ENDING_TRIM_ENTITY;
    }
    endgame.markResolved(ending);
    this._state.advanceRevision();
    const details: Record<string, unknown> = {
      ending,
      passed,
      reason: zeroPower ? "target_zero_power" : "score_threshold",
      score,
      threshold,
      target_power: this._targetPower(),
      invested: endgame.nonAttackView(),
      committed: deepClone(committed),
    };
    this._state.recordEvent("non_attack_declared", deepClone(details));
    return StateResult.success(details).withEvent("non_attack_declared", details);
  }

  view(): Record<string, unknown> {
    if (this._state === null || !this._state.endgame) {
      return {};
    }
    return {
      non_attack: this._state.endgame.nonAttackView(),
      threshold: this.calculateThreshold(),
      score: this.attackScore(),
      target_power: this._targetPower(),
      can_declare: this.canDeclare().ok,
    };
  }

  private _topRankReached(): boolean {
    if (this._state === null) {
      return false;
    }
    for (const factionId of NonAttackService.CONTESTED_FACTION_IDS) {
      if (this._state.ranks.tier(factionId) >= RankDefinition.MAX_TIER_INDEX) {
        return true;
      }
    }
    return false;
  }

  private _allContestedCollapsed(): boolean {
    if (this._state === null) {
      return false;
    }
    for (const factionId of NonAttackService.CONTESTED_FACTION_IDS) {
      const deck = this._state.getFactionDeck(factionId);
      if (deck === null || !deck.collapsed) {
        return false;
      }
    }
    return true;
  }

  private _targetPower(): number {
    if (this._state === null) {
      return 0;
    }
    const target = this._state.getFactionDeck(NonAttackService.TARGET_FACTION_ID);
    return target !== null ? target.condition.power() : 0;
  }

  private _collapseTarget(): void {
    if (this._state === null) {
      return;
    }
    const target = this._state.getFactionDeck(NonAttackService.TARGET_FACTION_ID);
    if (target === null || target.collapsed) {
      return;
    }
    target.condition.markCollapsed();
    target.clearFaceUp();
    target.clearInternalMonthEntry();
  }

  private _commitHandCards(endgame: EndgameState): {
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
    if (this._content === null || this._state === null) {
      return committed;
    }
    // 暗牌仓里的牌同样可以投入（2026-11-28）
    for (const rawId of [...this._state.hand, ...this._state.darkVault]) {
      const instanceId = String(rawId);
      if (!this._state.isInHand(instanceId) && !this._state.darkVault.includes(instanceId)) {
        continue;
      }
      const instance = this._state.getInstance(instanceId);
      if (instance === null) {
        continue;
      }
      const definition = this._content.getCard(instance.definitionId);
      if (definition === null) {
        continue;
      }
      const kind = this._kindForCard(definition.type);
      if (kind.length === 0) {
        continue;
      }
      if (this._state.darkVault.includes(instanceId)) {
        this._state.darkVault = this._state.darkVault.filter((id) => id !== instanceId);
      }
      this._consumeCard(instanceId, instance);
      committed[kind] = toInt(committed[kind], 0) + 1;
      committed.instance_ids.push(instanceId);
    }
    if (committed.dark > 0) {
      endgame.invest(EndgameState.KIND_DARK, committed.dark);
    }
    if (committed.person > 0) {
      endgame.invest(EndgameState.KIND_PERSON, committed.person);
    }
    if (committed.item > 0) {
      endgame.invest(EndgameState.KIND_ITEM, committed.item);
    }
    return committed;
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

  private _consumeCard(instanceId: string, instance: CardInstance): void {
    if (this._state === null) {
      return;
    }
    this._state.removeFromHand(instanceId);
    if (this._state.items) {
      this._state.items.remove(instanceId);
    }
    instance.state = CardInstance.STATE_DESTROYED;
    instance.zone = CardInstance.ZONE_DESTROYED;
    instance.placementTargetId = "";
  }
}
