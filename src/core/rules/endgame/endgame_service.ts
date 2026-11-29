// Source: Myriad_Ruin/src/cards/rules/endgame/endgame_service.gd

import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone, toInt } from "../../gdcompat";
import { FlowState } from "../../state/flow_state";
import { MonthFlowSupport } from "../month_flow/month_flow_support";
import { RankService } from "../rank/rank_service";
import { StageService } from "../stage/stage_service";

export class EndgameService extends MonthFlowSupport {
  static readonly ENDING_TRIAL_PASSED = "ending.trial_passed";
  static readonly ENDING_RETIREMENT = "ending.retirement";
  static readonly TARGET_FACTION_ID = "nantianmen";
  static readonly CONTESTED_FACTION_IDS: readonly string[] = [
    "yiti",
    "jiulv",
    "data_sanctum",
  ];
  static readonly LOW_POLLUTION_THRESHOLD = 30;

  override evaluateMonthEnd(closedMonth: number): Record<string, unknown> {
    if (this._runState === null) {
      return { ok: true };
    }
    if (this._runState.isRunEnded()) {
      return { ok: true, already_ended: true };
    }
    if (this._runState.player.sanity() <= 0) {
      return {
        ok: true,
        ending: MonthFlowSupport.ENDING_AGENT_DEATH,
        reason: "sanity_zero",
      };
    }
    const worldWill = this._evaluateWorldWill(closedMonth);
    if (
      !(worldWill.ok ?? true) &&
      String(worldWill.ending ?? "") === MonthFlowSupport.ENDING_ACCOUNT_CLEAR
    ) {
      return {
        ok: true,
        ending: MonthFlowSupport.ENDING_ACCOUNT_CLEAR,
        reason: "world_will_deadline",
      };
    }
    this._noteThreeFactionsCollapsed();
    if (this._targetCollapsed()) {
      return {
        ok: true,
        ending: MonthFlowSupport.ENDING_TRIM_ENTITY,
        reason: "nantianmen_collapsed",
      };
    }
    const heldMonths = this._trackLowPollution();
    let requiredMonths = this._ruleConfig().trialPassedHoldMonths;
    if (this._runState.endgame.bLineTakeoverActive()) {
      requiredMonths += this._ruleConfig().bLineTakeoverPenaltyMonths;
    }
    if (requiredMonths > 0 && heldMonths >= requiredMonths) {
      this._runState.recordEvent("trial_passed_hold_reached", {
        month: closedMonth,
        held_months: heldMonths,
        required: requiredMonths,
      });
      return {
        ok: true,
        ending: EndgameService.ENDING_TRIAL_PASSED,
        reason: "low_pollution_hold",
      };
    }
    if (
      this._runState.flow.retireRequested() &&
      this._evidenceCount() >= this._ruleConfig().retirementEvidenceRequired
    ) {
      return {
        ok: true,
        ending: EndgameService.ENDING_RETIREMENT,
        reason: "retire_requested",
      };
    }
    return { ok: true, reason: "none" };
  }

  override _evaluateWorldWill(closedMonth: number): Record<string, unknown> {
    if (this._runState === null) return { ok: true };
    const worldWill = asDict(this._runState.flags[FlowState.KEY_WORLD_WILL]);
    if (Object.keys(worldWill).length === 0) {
      return { ok: true };
    }
    const deadline = toInt(worldWill.deadline_month, 0);
    if (closedMonth < deadline) {
      return { ok: true };
    }
    if (this._anyFactionCollapsed()) {
      delete this._runState.flags[FlowState.KEY_WORLD_WILL];
      this._runState.recordEvent("world_will_cleared", { month: closedMonth });
      return { ok: true };
    }
    return { ok: false, ending: MonthFlowSupport.ENDING_ACCOUNT_CLEAR };
  }

  override _concludeAccountCleared(closedMonth: number): Record<string, unknown> {
    if (this._runState === null) return { ok: false };
    this._runState.markRunEnded(MonthFlowSupport.ENDING_ACCOUNT_CLEAR);
    const report = this._buildMonthReport(closedMonth, true);
    report.ending = MonthFlowSupport.ENDING_ACCOUNT_CLEAR;
    this._runState.flow.setMonthReport(report);
    this._runState.recordEvent("month_report_ready", report);
    this._runState.recordEvent("run_ended", {
      outcome_name: this._endingOutcomeName(MonthFlowSupport.ENDING_ACCOUNT_CLEAR, ""),
      summary: { ending: MonthFlowSupport.ENDING_ACCOUNT_CLEAR, month: closedMonth },
    });
    delete this._runState.flags[FlowState.KEY_WORLD_WILL];
    return { ok: true, report: deepClone(report), terminal: true };
  }

  override _updateWorldWillThreat(closedMonth: number): void {
    if (this._runState === null) return;
    const worldWill = asDict(this._runState.flags[FlowState.KEY_WORLD_WILL]);
    if (Object.keys(worldWill).length > 0) {
      if (this._anyFactionCollapsed()) {
        delete this._runState.flags[FlowState.KEY_WORLD_WILL];
        this._runState.recordEvent("world_will_cleared", { month: closedMonth });
      }
      return;
    }
    const totalExposure = toInt(this._runState.exposure.total, 0);
    const threshold = this._ruleConfig().exposureDangerThreshold;
    if (totalExposure < threshold) {
      return;
    }
    new RankService(this._runState, this._contentDb).onClearance("world_will_exposure");
    const grace =
      this._runState.ruleConfig !== null ? this._runState.ruleConfig.worldWillGraceMonths : 3;
    this._runState.flow.setWorldWill({
      deadline_month: closedMonth + grace,
    });
    this._runState.recordEvent("world_will_descend", {
      month: closedMonth,
      deadline_month: closedMonth + grace,
      exposure: totalExposure,
    });
  }

  override _anyFactionCollapsed(): boolean {
    if (this._contentDb === null || this._runState === null) return false;
    for (const definition of this._contentDb.getFactionDeckDefinitions()) {
      const state = this._runState.getFactionDeck(definition.factionId);
      if (state !== null && state.collapsed) {
        return true;
      }
    }
    return false;
  }

  private _noteThreeFactionsCollapsed(): boolean {
    if (this._runState === null) return false;
    if (!this._threeFactionsCollapsed()) {
      return false;
    }
    if (this._runState.flow.nonAttackWeakened()) {
      return true;
    }
    this._runState.flow.setNonAttackWeakened(true);
    this._runState.recordEvent("three_factions_collapsed_non_attack_weakened", {
      month: this._runState.month,
      faction_ids: [...EndgameService.CONTESTED_FACTION_IDS],
      threshold_before: this._ruleConfig().nonAttackBaseThreshold,
      threshold_after: this._ruleConfig().nonAttackAllCollapsedThreshold,
    });
    return true;
  }

  private _threeFactionsCollapsed(): boolean {
    if (this._runState === null) return false;
    for (const factionId of EndgameService.CONTESTED_FACTION_IDS) {
      const state = this._runState.getFactionDeck(factionId);
      if (state === null || !state.collapsed) {
        return false;
      }
    }
    return true;
  }

  private _targetCollapsed(): boolean {
    if (this._runState === null) return false;
    const target = this._runState.getFactionDeck(EndgameService.TARGET_FACTION_ID);
    return target !== null && target.collapsed;
  }

  private _trackLowPollution(): number {
    if (this._runState === null) return 0;
    if (
      this._runState.worldStage === StageService.EARLY ||
      !this._allFactionsBelow(EndgameService.LOW_POLLUTION_THRESHOLD)
    ) {
      this._runState.endgame.resetLowPollutionMonths();
      return 0;
    }
    return this._runState.endgame.noteLowPollutionMonth();
  }

  private _allFactionsBelow(threshold: number): boolean {
    if (this._contentDb === null || this._runState === null) return false;
    const definitions = this._contentDb.getFactionDeckDefinitions();
    if (definitions.length === 0) {
      return false;
    }
    for (const definition of definitions) {
      const state = this._runState.getFactionDeck(definition.factionId);
      if (state === null || state.collapsed || state.pollution >= threshold) {
        return false;
      }
    }
    return true;
  }

  private _evidenceCount(): number {
    return this._runState !== null ? this._runState.endgame.evidenceIds().length : 0;
  }

  private _ruleConfig(): RuleConfig {
    if (this._runState !== null && this._runState.ruleConfig !== null) {
      return this._runState.ruleConfig;
    }
    return new RuleConfig();
  }

  override concludeEnding(closedMonth: number, endingId: string): Record<string, unknown> {
    if (this._runState === null) return { ok: false };
    this._runState.markRunEnded(endingId);
    const report = this._buildMonthReport(closedMonth, true);
    report.ending = endingId;
    this._runState.flow.setMonthReport(report);
    this._runState.recordEvent("month_report_ready", report);
    this._runState.recordEvent("run_ended", {
      outcome_name: this._endingOutcomeName(endingId, ""),
      summary: { ending: endingId, month: closedMonth },
    });
    return { ok: true, report: deepClone(report), terminal: true };
  }

  override checkAgentDeath(closedMonth: number): Record<string, unknown> {
    if (this._runState === null || this._runState.player.sanity() > 0) {
      return {};
    }
    return this.concludeEnding(closedMonth, MonthFlowSupport.ENDING_AGENT_DEATH);
  }

  override _worldWillView(): Record<string, unknown> {
    if (this._runState === null) {
      return { active: false, deadline_month: 0 };
    }
    const worldWill = asDict(this._runState.flags[FlowState.KEY_WORLD_WILL]);
    if (Object.keys(worldWill).length === 0) {
      return { active: false, deadline_month: 0 };
    }
    return {
      active: true,
      deadline_month: toInt(worldWill.deadline_month, 0),
    };
  }
}
