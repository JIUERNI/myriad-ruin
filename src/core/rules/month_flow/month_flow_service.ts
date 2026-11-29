// Source: Myriad_Ruin/src/cards/rules/month_flow/month_flow_service.gd

import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../../config/port_options";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import type { RunState } from "../../state/run_state";
import type { ActionDeckService } from "../action_deck_service";
import { EndgameService } from "../endgame/endgame_service";
import type { ExposureService } from "../exposure_service";
import type { DarkCardRulesService } from "../faction/dark_card_rules_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import type { HandService } from "../hand_service";
import type { EffectResolver } from "../resolution/effect_resolver";
import { FaceUpService } from "./face_up_service";
import { MonthBatchService } from "./month_batch_service";
import { MonthEndService } from "./month_end_service";
import { MonthEventResponseService } from "./month_event_response_service";
import { MonthEventService } from "./month_event_service";
import { MonthFlowQueries } from "./month_flow_queries";
import { MonthFlowSupport } from "./month_flow_support";
import { MonthStartService } from "./month_start_service";

export class MonthFlowService extends MonthFlowSupport {
  private _start: MonthStartService;
  private _batch: MonthBatchService;
  private _end: MonthEndService;
  private _faceup: FaceUpService;
  private _event: MonthEventService;
  private _response: MonthEventResponseService;
  private _endgame: EndgameService;
  private _queries: MonthFlowQueries;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    actionDeckService: ActionDeckService | null,
    handService: HandService | null,
    factionDeckService: FactionDeckService | null,
    darkCardRulesService: DarkCardRulesService | null = null,
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
  ) {
    super(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._start = new MonthStartService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._batch = new MonthBatchService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._end = new MonthEndService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._faceup = new FaceUpService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._event = new MonthEventService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._response = new MonthEventResponseService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._endgame = new EndgameService(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._queries = new MonthFlowQueries(
      contentDb,
      runState,
      actionDeckService,
      handService,
      factionDeckService,
      darkCardRulesService,
      portOptions,
    );
    this._start.flow = this;
    this._batch.flow = this;
    this._end.flow = this;
    this._faceup.flow = this;
    this._event.flow = this;
    this._response.flow = this;
    this._endgame.flow = this;
    this._queries.flow = this;
  }

  override beginFirstMonth(): Record<string, unknown> {
    return this._start.beginFirstMonth();
  }

  override beginMonth(): Record<string, unknown> {
    return this._start.beginMonth();
  }

  override _advanceAfterMonthReport(): Record<string, unknown> {
    return this._start._advanceAfterMonthReport();
  }

  override _beginFactionMonth(): Record<string, unknown> {
    return this._start._beginFactionMonth();
  }

  override _completeFactionMonth(
    factionIds: string[],
    publicReveals: Record<string, unknown>[],
    detonationsProcessed: number,
  ): Record<string, unknown> {
    return this._start._completeFactionMonth(factionIds, publicReveals, detonationsProcessed);
  }

  override _resolvePendingDarkSeeds(): void {
    this._start._resolvePendingDarkSeeds();
  }

  override _consumeDueFaceUpEffects(
    state: RunState | null,
    targetMonth: number,
    effectResolver: EffectResolver | null,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    return this._batch._consumeDueFaceUpEffects(
      state,
      targetMonth,
      effectResolver,
      factionService,
      handService,
      exposureService,
    );
  }

  override _preflightBatches(factionIds: string[], batchMonth = -1): Record<string, unknown> {
    return this._batch._preflightBatches(factionIds, batchMonth);
  }

  override _resolvePendingDetonations(advanceRevision: boolean): Record<string, unknown> {
    return this._batch._resolvePendingDetonations(advanceRevision);
  }

  override _retryDarkResolutionRecovery(): Record<string, unknown> {
    return this._batch._retryDarkResolutionRecovery();
  }

  override _hasDarkResolutionRecovery(): boolean {
    return this._batch._hasDarkResolutionRecovery();
  }

  override endMonth(): Record<string, unknown> {
    return this._end.endMonth();
  }

  override _monthEndResult(
    closedMonth: number,
    eventPending: boolean,
    eventIds: string[],
    report: Record<string, unknown>,
    terminal: boolean,
  ): Record<string, unknown> {
    return this._end._monthEndResult(closedMonth, eventPending, eventIds, report, terminal);
  }

  override _settleMonthEnd(closedMonth: number): Record<string, unknown> {
    return this._end._settleMonthEnd(closedMonth);
  }

  override _closeMonthEvents(closedMonth: number): Record<string, unknown> {
    return this._end._closeMonthEvents(closedMonth);
  }

  override _propagateCollapses(): Record<string, unknown> {
    return this._end._propagateCollapses();
  }

  override _adjacentFactionIds(factionId: string): string[] {
    return this._end._adjacentFactionIds(factionId);
  }

  override _buildMonthReport(closedMonth: number, terminal: boolean): Record<string, unknown> {
    return this._end._buildMonthReport(closedMonth, terminal);
  }

  override _moveUnspentActionsToDiscard(): void {
    this._end._moveUnspentActionsToDiscard();
  }

  override _consumeCommittedActions(): void {
    this._end._consumeCommittedActions();
  }

  override lockFaceUpIntervention(
    factionId: string,
    interventionId: string,
    cardInstanceId: string,
  ): Record<string, unknown> {
    return this._faceup.lockFaceUpIntervention(factionId, interventionId, cardInstanceId);
  }

  override _resolvePendingFaceUps(closedMonth: number): void {
    this._faceup._resolvePendingFaceUps(closedMonth);
  }

  override _nextMonthPreviewForCard(card: CardDefinition | null): Record<string, unknown> {
    return this._faceup._nextMonthPreviewForCard(card);
  }

  override _nextMonthEffectRefsForCard(card: CardDefinition | null): string[] {
    return this._faceup._nextMonthEffectRefsForCard(card);
  }

  override _interventionEffectRefsForCard(card: CardDefinition | null): string[] {
    return this._faceup._interventionEffectRefsForCard(card);
  }

  override _faceUpEffectRefs(card: CardDefinition | null, effectKey: string): string[] {
    return this._faceup._faceUpEffectRefs(card, effectKey);
  }

  override _generateMonthEvents(): Record<string, unknown>[] {
    return this._event._generateMonthEvents();
  }

  override _eventTriggerMatches(definition: Record<string, unknown>): boolean {
    return this._event._eventTriggerMatches(definition);
  }

  override _storedMonthEventStates(): Record<string, unknown>[] {
    return this._event._storedMonthEventStates();
  }

  override _hasPendingMonthEvent(): boolean {
    return this._event._hasPendingMonthEvent();
  }

  override _applyMonthEventEffects(
    effectRefs: unknown[],
    outcome: string,
    inlineEffects: Record<string, unknown>[],
    moneyCost: number,
    handCostInstanceIds: string[],
  ): Record<string, unknown> {
    return this._event._applyMonthEventEffects(
      effectRefs,
      outcome,
      inlineEffects,
      moneyCost,
      handCostInstanceIds,
    );
  }

  override _removeEventHandCostCards(
    state: RunState,
    instanceIds: string[],
    reason: string,
  ): Record<string, unknown> {
    return this._event._removeEventHandCostCards(state, instanceIds, reason);
  }

  override _eventHandCostInstances(acceptCost: Record<string, unknown>): string[] {
    return this._event._eventHandCostInstances(acceptCost);
  }

  override _monthEventEffectContext(
    state: RunState,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    return this._event._monthEventEffectContext(state, factionService, handService, exposureService);
  }

  override _allMonthEventInstancesConsumed(events: unknown[]): boolean {
    return this._event._allMonthEventInstancesConsumed(events);
  }

  override _visiblePendingEvents(): Record<string, unknown>[] {
    return this._event._visiblePendingEvents();
  }

  override respondMonthEvent(responseId: string, cardInstanceId = ""): Record<string, unknown> {
    return this._response.respondMonthEvent(responseId, cardInstanceId);
  }

  override _evaluateWorldWill(closedMonth: number): Record<string, unknown> {
    return this._endgame._evaluateWorldWill(closedMonth);
  }

  override _concludeAccountCleared(closedMonth: number): Record<string, unknown> {
    return this._endgame._concludeAccountCleared(closedMonth);
  }

  override _updateWorldWillThreat(closedMonth: number): void {
    this._endgame._updateWorldWillThreat(closedMonth);
  }

  override _anyFactionCollapsed(): boolean {
    return this._endgame._anyFactionCollapsed();
  }

  override evaluateMonthEnd(closedMonth: number): Record<string, unknown> {
    return this._endgame.evaluateMonthEnd(closedMonth);
  }

  override _worldWillView(): Record<string, unknown> {
    return this._endgame._worldWillView();
  }

  override concludeEnding(closedMonth: number, endingId: string): Record<string, unknown> {
    return this._endgame.concludeEnding(closedMonth, endingId);
  }

  override checkAgentDeath(closedMonth: number): Record<string, unknown> {
    return this._endgame.checkAgentDeath(closedMonth);
  }

  override getStatus(): Record<string, unknown> {
    return this._queries.getStatus();
  }

  override getMonthSummary(): Record<string, unknown> {
    return this._queries.getMonthSummary();
  }

  override getContentReadiness(): Record<string, unknown> {
    return this._queries.getContentReadiness();
  }
}
