// Source: Myriad_Ruin/src/cards/rules/month_flow/month_end_service.gd

import { CardType } from "../../content/card_context_enum";
import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { InterestService } from "../economy/interest_service";
import { SanctumWitnessService } from "../economy/sanctum_witness_service";
import { BLineTakeoverService } from "../endgame/b_line_takeover_service";
import { CardErrorCodes } from "../error_codes";
import { RankService } from "../rank/rank_service";
import { MonthFlowSupport } from "./month_flow_support";

export class MonthEndService extends MonthFlowSupport {
  override endMonth(): Record<string, unknown> {
    if (!this._isReady() || this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    if (this._runState.phase !== RunState.PHASE_PLACEMENT) {
      return this._failure(MonthFlowSupport.CODE_WRONG_PHASE);
    }
    const flowState = this._getFlowState();
    if (
      toInt(flowState.begun_month, -1) !== this._runState.month ||
      !flowState.batches_complete
    ) {
      return this._failure(MonthFlowSupport.CODE_MONTH_FLOW_NOT_BEGUN);
    }
    const closedMonth = this._runState.month;
    this._moveUnspentActionsToDiscard();
    const settlement = this._settleMonthEnd(closedMonth);
    if (!settlement.ok) {
      return settlement;
    }
    const terminal = Boolean(settlement.terminal);
    const report = asDict(settlement.report);
    const events = !terminal ? this._generateMonthEvents() : [];
    const eventIds: string[] = [];
    for (const eventData of events) {
      eventIds.push(String(eventData.event_id ?? ""));
    }
    if (events.length === 0) {
      delete this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION];
      this._runState.setPhase(RunState.PHASE_MONTH_REPORT);
      this._runState.advanceRevision();
      return this._monthEndResult(closedMonth, false, eventIds, report, terminal);
    }
    this._runState.flow.setMonthEndResolution({
      month: closedMonth,
      events: deepClone(events),
      event_index: 0,
      responded: [],
    });
    this._runState.setPhase(RunState.PHASE_MONTH_EVENT_RESPONSE);
    this._runState.advanceRevision();
    this._runState.recordEvent("month_event_response_started", {
      month: closedMonth,
      event_ids: eventIds,
    });
    return this._monthEndResult(closedMonth, true, eventIds, report, terminal);
  }

  override _monthEndResult(
    closedMonth: number,
    eventPending: boolean,
    eventIds: string[],
    report: Record<string, unknown>,
    terminal: boolean,
  ): Record<string, unknown> {
    if (this._runState === null) return { ok: false };
    return {
      ok: true,
      closed_month: closedMonth,
      month: this._runState.month,
      phase: this._runState.phase,
      event_pending: eventPending,
      pending_event_ids: eventIds,
      action_cards_drawn: 0,
      pending_hooks: [],
      report: deepClone(report),
      run_ended: terminal,
      outcome_name: terminal
        ? this._endingOutcomeName(
            String(this._runState.flags[FlowState.KEY_ENDING] ?? MonthFlowSupport.ENDING_TRIM_ENTITY),
            "",
          )
        : "",
      resolution_history_count: this._runState.resolutionHistory.length,
      content_readiness: this.getContentReadiness(),
      step_status: this._stepStatus(0),
    };
  }

  override _settleMonthEnd(closedMonth: number): Record<string, unknown> {
    if (this._runState === null) {
      return this._failure(MonthFlowSupport.CODE_RUN_NOT_STARTED);
    }
    this._resolvePendingFaceUps(closedMonth);
    const collapseResult = this._propagateCollapses();
    if (!collapseResult.ok) {
      return collapseResult;
    }
    this._consumeCommittedActions();
    const interestVerdict = new InterestService(this._runState).onMonthEnd(closedMonth);
    if (interestVerdict.agent_death) {
      return this.flow!.concludeEnding(closedMonth, MonthFlowSupport.ENDING_AGENT_DEATH);
    }
    const sanityDeath = this.flow!.checkAgentDeath(closedMonth);
    if (Object.keys(sanityDeath).length > 0) {
      return sanityDeath;
    }
    const sanctumVerdict = new SanctumWitnessService(this._runState).onMonthEnd(closedMonth);
    if (sanctumVerdict.named_death) {
      return this.flow!.concludeEnding(closedMonth, MonthFlowSupport.ENDING_AGENT_DEATH);
    }
    const branchResult = new RankService(this._runState, this._contentDb).evaluateBranches();
    if (!branchResult.ok) {
      return { ok: false, code: branchResult.code, details: branchResult.details };
    }
    new BLineTakeoverService(this._runState).onMonthEnd();
    const endgameVerdict = this.flow!.evaluateMonthEnd(closedMonth);
    const ending = String(endgameVerdict.ending ?? "");
    if (ending.length > 0) {
      if (ending === MonthFlowSupport.ENDING_ACCOUNT_CLEAR) {
        return this._concludeAccountCleared(closedMonth);
      }
      return this.flow!.concludeEnding(closedMonth, ending);
    }
    const report = this._buildMonthReport(closedMonth, false);
    this._runState.flow.setMonthReport(report);
    this._runState.recordEvent("month_report_ready", report);
    this._runState.recordEvent("month_ended", { month: closedMonth });
    this._updateWorldWillThreat(closedMonth);
    return { ok: true, report: deepClone(report), terminal: false };
  }

  override _closeMonthEvents(closedMonth: number): Record<string, unknown> {
    if (this._runState === null) return { ok: false };
    delete this._runState.flags[FlowState.KEY_MONTH_END_RESOLUTION];
    this._runState.setPhase(RunState.PHASE_MONTH_REPORT);
    const report = asDict(this._runState.flags[FlowState.KEY_MONTH_REPORT]);
    const terminal = Boolean(this._runState.flags[FlowState.KEY_RUN_ENDED]);
    return this._monthEndResult(closedMonth, false, [], report, terminal);
  }

  override _propagateCollapses(): Record<string, unknown> {
    if (
      this._runState === null ||
      this._contentDb === null ||
      this._factionDeckService === null
    ) {
      return { ok: false, code: CardErrorCodes.RUN_NOT_STARTED };
    }
    const queue: string[] = [];
    for (const definition of this._contentDb.getFactionDeckDefinitions()) {
      const state = this._runState.getFactionDeck(definition.factionId);
      if (state !== null && state.collapsed && !state.collapsePropagated) {
        queue.push(definition.factionId);
      }
    }
    const eventStart = this._runState.eventLog.size();
    let cursor = 0;
    while (cursor < queue.length) {
      const sourceId = queue[cursor]!;
      cursor += 1;
      const sourceState = this._runState.getFactionDeck(sourceId);
      if (sourceState === null || !sourceState.collapsed || sourceState.collapsePropagated) {
        continue;
      }
      sourceState.collapsePropagated = true;
      const targets = this._adjacentFactionIds(sourceId);
      for (const targetId of targets) {
        const targetState = this._runState.getFactionDeck(targetId);
        if (targetState === null || targetState.collapsed) {
          continue;
        }
        const propagationPollution =
          this._runState.ruleConfig !== null
            ? this._runState.ruleConfig.collapsePropagationPollution
            : new RuleConfig().collapsePropagationPollution;
        const mutation = this._factionDeckService.applyPollution(
          targetId,
          propagationPollution,
          true,
        );
        if (!mutation.ok) {
          return {
            ok: false,
            code: String(mutation.code ?? CardErrorCodes.FACTION_POLLUTION_INVALID),
          };
        }
        this._runState.recordEvent("faction_collapse_spread", {
          source_faction_id: sourceId,
          faction_id: targetId,
          amount: propagationPollution,
          pollution: toInt(mutation.pollution, targetState.pollution),
          collapsed: targetState.collapsed,
        });
        if (
          targetState.collapsed &&
          !targetState.collapsePropagated &&
          !queue.includes(targetId)
        ) {
          queue.push(targetId);
        }
      }
      this._runState.recordEvent("faction_collapse_propagated", {
        faction_id: sourceId,
        target_faction_ids: [...targets],
      });
    }
    return {
      ok: true,
      events: this._runState.eventLog.getEventsFrom(eventStart),
    };
  }

  override _adjacentFactionIds(factionId: string): string[] {
    const result: string[] = [];
    if (this._runState === null) return result;
    let rawGraph: unknown = this._contentDb !== null ? this._contentDb.getFactionAdjacency() : {};
    if (FlowState.KEY_FACTION_ADJACENCY in this._runState.flags) {
      const injectedGraph = this._runState.flags[FlowState.KEY_FACTION_ADJACENCY];
      if (isPlainObject(injectedGraph)) {
        rawGraph = injectedGraph;
      }
    }
    if (!isPlainObject(rawGraph)) {
      return result;
    }
    const direct = rawGraph[factionId];
    if (Array.isArray(direct)) {
      for (const rawId of direct) {
        const adjacentId = String(rawId);
        if (
          adjacentId !== factionId &&
          this._runState.getFactionDeck(adjacentId) !== null &&
          !result.includes(adjacentId)
        ) {
          result.push(adjacentId);
        }
      }
    }
    for (const [sourceId, rawTargets] of Object.entries(rawGraph)) {
      if (
        Array.isArray(rawTargets) &&
        rawTargets.includes(factionId) &&
        sourceId !== factionId &&
        this._runState.getFactionDeck(sourceId) !== null &&
        !result.includes(sourceId)
      ) {
        result.push(sourceId);
      }
    }
    return result;
  }

  override _buildMonthReport(closedMonth: number, terminal: boolean): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) return {};
    const collapsedIds: string[] = [];
    for (const definition of this._contentDb.getFactionDeckDefinitions()) {
      const state = this._runState.getFactionDeck(definition.factionId);
      if (state !== null && state.collapsed) {
        collapsedIds.push(definition.factionId);
      }
    }
    return {
      month: closedMonth,
      collapsed_faction_ids: collapsedIds,
      dark_detonations: this._currentMonthDarkDetonations(),
      terminal,
      ending: String(this._runState.flags[FlowState.KEY_ENDING] ?? ""),
      world_will: this._worldWillView(),
    };
  }

  override _moveUnspentActionsToDiscard(): void {
    if (this._runState === null || this._contentDb === null) return;
    for (const instanceId of [...this._runState.hand]) {
      const instance = this._runState.getInstance(instanceId);
      if (instance === null) {
        continue;
      }
      const definition = this._contentDb.getCard(instance.definitionId);
      if (definition === null || definition.type !== CardType.ACTION) {
        continue;
      }
      this._runState.removeFromHand(instanceId);
      if (!this._runState.actionDiscardPile.includes(instanceId)) {
        this._runState.actionDiscardPile.push(instanceId);
      }
      instance.zone = CardInstance.ZONE_ACTION_DISCARD;
      instance.state = CardInstance.STATE_IDLE;
      instance.placementTargetId = "";
    }
  }

  override _consumeCommittedActions(): void {
    if (this._runState === null || this._contentDb === null) return;
    for (const targetState of this._runState.getTargetStates()) {
      for (const instanceId of [...targetState.occupiedBy]) {
        const instance = this._runState.getInstance(instanceId);
        if (instance !== null && instance.zone === CardInstance.ZONE_TARGET) {
          const definition = this._contentDb.getCard(instance.definitionId);
          if (definition !== null && definition.type === CardType.ACTION) {
            this._runState.removeFromHand(instanceId);
            this._runState.removeFromDrawPile(instanceId);
            this._runState.addToDiscard(instanceId);
            instance.zone = CardInstance.ZONE_ACTION_DISCARD;
            instance.state = CardInstance.STATE_IDLE;
            instance.placementTargetId = "";
          }
        }
        targetState.release(instanceId);
      }
    }
  }
}
