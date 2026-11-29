// Source: Myriad_Ruin/src/cards/rules/month_flow/month_flow_support.gd

import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../../config/port_options";
import { CardType } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import { RuleConfig } from "../../content/rule_config";
import { asArray, asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import type { ActionDeckService } from "../action_deck_service";
import { CardErrorCodes } from "../error_codes";
import { ExposureService } from "../exposure_service";
import type { DarkCardRulesService } from "../faction/dark_card_rules_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import type { HandService } from "../hand_service";
import { CheckExecutor } from "../resolution/check_executor";
import { EffectResolver } from "../resolution/effect_resolver";
import { StageService } from "../stage/stage_service";
import { VisibilityRules } from "../visibility/visibility_rules";

export interface MonthFlowDelegate {
  beginFirstMonth(): Record<string, unknown>;
  beginMonth(): Record<string, unknown>;
  _advanceAfterMonthReport(): Record<string, unknown>;
  _beginFactionMonth(): Record<string, unknown>;
  _completeFactionMonth(
    factionIds: string[],
    publicReveals: Record<string, unknown>[],
    detonationsProcessed: number,
  ): Record<string, unknown>;
  endMonth(): Record<string, unknown>;
  _monthEndResult(
    closedMonth: number,
    eventPending: boolean,
    eventIds: string[],
    report: Record<string, unknown>,
    terminal: boolean,
  ): Record<string, unknown>;
  respondMonthEvent(responseId: string, cardInstanceId?: string): Record<string, unknown>;
  checkAgentDeath(closedMonth: number): Record<string, unknown>;
  _settleMonthEnd(closedMonth: number): Record<string, unknown>;
  _evaluateWorldWill(closedMonth: number): Record<string, unknown>;
  _concludeAccountCleared(closedMonth: number): Record<string, unknown>;
  _updateWorldWillThreat(closedMonth: number): void;
  _anyFactionCollapsed(): boolean;
  evaluateMonthEnd(closedMonth: number): Record<string, unknown>;
  _closeMonthEvents(closedMonth: number): Record<string, unknown>;
  lockFaceUpIntervention(
    factionId: string,
    interventionId: string,
    cardInstanceId: string,
  ): Record<string, unknown>;
  _generateMonthEvents(): Record<string, unknown>[];
  _eventTriggerMatches(definition: Record<string, unknown>): boolean;
  _storedMonthEventStates(): Record<string, unknown>[];
  _hasPendingMonthEvent(): boolean;
  _applyMonthEventEffects(
    effectRefs: unknown[],
    outcome: string,
    inlineEffects: Record<string, unknown>[],
    moneyCost: number,
    handCostInstanceIds: string[],
  ): Record<string, unknown>;
  _removeEventHandCostCards(
    state: RunState,
    instanceIds: string[],
    reason: string,
  ): Record<string, unknown>;
  _eventHandCostInstances(acceptCost: Record<string, unknown>): string[];
  _monthEventEffectContext(
    state: RunState,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown>;
  _allMonthEventInstancesConsumed(events: unknown[]): boolean;
  _resolvePendingFaceUps(closedMonth: number): void;
  _resolvePendingDarkSeeds(): void;
  _nextMonthPreviewForCard(card: CardDefinition | null): Record<string, unknown>;
  _nextMonthEffectRefsForCard(card: CardDefinition | null): string[];
  _interventionEffectRefsForCard(card: CardDefinition | null): string[];
  _faceUpEffectRefs(card: CardDefinition | null, effectKey: string): string[];
  _propagateCollapses(): Record<string, unknown>;
  _adjacentFactionIds(factionId: string): string[];
  _buildMonthReport(closedMonth: number, terminal: boolean): Record<string, unknown>;
  _worldWillView(): Record<string, unknown>;
  concludeEnding(closedMonth: number, endingId: string): Record<string, unknown>;
  _moveUnspentActionsToDiscard(): void;
  _consumeCommittedActions(): void;
  _consumeDueFaceUpEffects(
    state: RunState | null,
    targetMonth: number,
    effectResolver: EffectResolver | null,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown>;
  _preflightBatches(factionIds: string[], batchMonth?: number): Record<string, unknown>;
  _resolvePendingDetonations(advanceRevision: boolean): Record<string, unknown>;
  _retryDarkResolutionRecovery(): Record<string, unknown>;
  _hasDarkResolutionRecovery(): boolean;
  getStatus(): Record<string, unknown>;
  getMonthSummary(): Record<string, unknown>;
  _visiblePendingEvents(): Record<string, unknown>[];
  getContentReadiness(): Record<string, unknown>;
}

export class MonthFlowSupport {
  static readonly DOCUMENTED_STEP_IDS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  static readonly CODE_RUN_NOT_STARTED = "RUN_NOT_STARTED";
  static readonly CODE_WRONG_PHASE = "WRONG_PHASE";
  static readonly CODE_MONTH_FLOW_ALREADY_BEGUN = "MONTH_FLOW_ALREADY_BEGUN";
  static readonly CODE_MONTH_FLOW_NOT_BEGUN = "MONTH_FLOW_NOT_BEGUN";
  static readonly CODE_NO_ELIGIBLE_FACTIONS = "NO_ELIGIBLE_FACTIONS";
  static readonly CODE_ACTION_CONTENT_PENDING = "MONTH_ACTION_CONTENT_PENDING";
  static readonly CODE_MONTH_EVENT_NOT_PENDING = "MONTH_EVENT_NOT_PENDING";
  static readonly CODE_INVALID_RESPONSE = "INVALID_RESPONSE";

  static readonly EVENT_ATTRIBUTE_NAMES: Record<string, string> = {
    physique: "体魄",
    intelligence: "智力",
    immortal_art: "仙术",
    reputation: "声望",
  };

  static readonly ENDING_TRIM_ENTITY = "ending.trim_entity";
  static readonly ENDING_ACCOUNT_CLEAR = "ending.account_clear";
  static readonly ENDING_AGENT_DEATH = "ending.agent_death";

  protected _contentDb: ContentDB | null;
  protected _runState: RunState | null;
  protected _actionDeckService: ActionDeckService | null;
  protected _handService: HandService | null;
  protected _factionDeckService: FactionDeckService | null;
  protected _darkCardRulesService: DarkCardRulesService | null;
  protected _effectResolver: EffectResolver;
  protected _checkExecutor: CheckExecutor;
  protected _exposureService: ExposureService;
  protected _portOptions: PortBehaviorOptions;

  flow: MonthFlowDelegate | null = null;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    actionDeckService: ActionDeckService | null,
    handService: HandService | null,
    factionDeckService: FactionDeckService | null,
    darkCardRulesService: DarkCardRulesService | null = null,
    portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._actionDeckService = actionDeckService;
    this._handService = handService;
    this._factionDeckService = factionDeckService;
    this._darkCardRulesService = darkCardRulesService;
    this._portOptions = portOptions;
    this._effectResolver = new EffectResolver(this._contentDb, this._factionDeckService);
    this._checkExecutor = new CheckExecutor(
      this._runState !== null ? this._runState.ruleConfig : null,
    );
    this._exposureService = new ExposureService(
      this._runState,
      this._runState !== null ? this._runState.ruleConfig : null,
    );
  }

  protected _endingOutcomeName(endingId: string, fallback: string): string {
    if (this._contentDb === null) {
      return fallback;
    }
    const definition = this._contentDb.getEnding(endingId);
    if (definition === null || definition.outcomeName.length === 0) {
      return fallback;
    }
    return definition.outcomeName;
  }

  protected _eligibleFactionIds(): string[] {
    const result: string[] = [];
    if (this._runState === null || this._contentDb === null) {
      return result;
    }
    const drawGate =
      this._runState.ruleConfig !== null ? this._runState.ruleConfig.nantianmenDrawStartStage : "";
    for (const definition of this._contentDb.getFactionDeckDefinitions()) {
      const state = this._runState.getFactionDeck(definition.factionId);
      if (state === null || !state.initialized || state.collapsed) {
        continue;
      }
      if (
        definition.factionId === "nantianmen" &&
        drawGate.length > 0 &&
        !this._stageReached(drawGate)
      ) {
        continue;
      }
      result.push(definition.factionId);
    }
    return result;
  }

  protected _stageReached(requiredStage: string): boolean {
    if (this._runState === null) return true;
    const current = this._runState.worldStage;
    if (requiredStage === StageService.EARLY) return true;
    if (requiredStage === StageService.MID) {
      return current === StageService.MID || current === StageService.LATE;
    }
    if (requiredStage === StageService.LATE) {
      return current === StageService.LATE;
    }
    return true;
  }

  protected _isFactionPublic(factionId: string): boolean {
    return VisibilityRules.isFactionPublicState(this._runState, factionId);
  }

  protected _configuredActionDrawCount(): number {
    return this._runState !== null && this._runState.ruleConfig !== null
      ? this._runState.ruleConfig.actionCardsDrawnPerMonth
      : new RuleConfig().actionCardsDrawnPerMonth;
  }

  protected _dictionaryCopy(value: unknown): Record<string, unknown> {
    return isPlainObject(value) ? deepClone(value) : {};
  }

  protected _eventEffectText(effectIds: unknown[], fallback: string): string {
    if (this._contentDb === null) {
      return fallback;
    }
    const texts: string[] = [];
    for (const effectIdValue of effectIds) {
      const effect = this._contentDb.getEffect(String(effectIdValue));
      const text = String(effect.display_text ?? "");
      if (text.length > 0) {
        texts.push(text);
      }
    }
    return texts.length > 0 ? texts.join("、") : fallback;
  }

  protected _eventProbabilitySpec(attributeCheck: Record<string, unknown>): Record<string, unknown> {
    const spec = deepClone(attributeCheck);
    if (Object.keys(spec).length > 0) {
      spec.type = "probability";
    }
    return spec;
  }

  protected _eventResponseBlockReason(
    definition: Record<string, unknown>,
    responseId: string,
  ): string {
    if (responseId === "decline" || this._runState === null) {
      return "";
    }
    const acceptCost = asDict(definition.accept_cost);
    if (this._runState.money < toInt(acceptCost.money, 0)) {
      return CardErrorCodes.NOT_ENOUGH_MONEY;
    }
    if ("hand_type" in acceptCost) {
      const requiredCount = toInt(acceptCost.count, 0);
      if (this._eventHandCostInstances(acceptCost).length < requiredCount) {
        return CardErrorCodes.NOT_ENOUGH_CONTACTS;
      }
    }
    return "";
  }

  protected _eventEffectResultTexts(results: unknown[]): string[] {
    const texts: string[] = [];
    for (const resultValue of results) {
      if (!isPlainObject(resultValue)) {
        continue;
      }
      const effectId = String(resultValue.effect_id ?? "");
      let text = "";
      if (effectId.length > 0 && this._contentDb !== null) {
        text = String(this._contentDb.getEffect(effectId).display_text ?? "");
      }
      if (text.length === 0 && String(resultValue.type ?? "") === "attribute") {
        const delta = toInt(resultValue.delta, 0);
        const signDelta = delta >= 0 ? `+${delta}` : String(delta);
        text = `${this._attributeDisplayName(String(resultValue.attribute ?? ""))} ${signDelta}`;
      }
      if (text.length === 0) {
        continue;
      }
      texts.push(text);
    }
    return texts;
  }

  protected _attributeDisplayName(attributeId: string): string {
    return MonthFlowSupport.EVENT_ATTRIBUTE_NAMES[attributeId] ?? attributeId;
  }

  protected _currentMonthDarkDetonations(): Record<string, unknown>[] {
    const result: Record<string, unknown>[] = [];
    if (this._runState === null) {
      return result;
    }
    for (const rawEvent of this._runState.eventLog.getEvents()) {
      if (
        String(rawEvent.kind ?? "") !== "dark_card_detonated" ||
        toInt(rawEvent.month, -1) !== this._runState.month
      ) {
        continue;
      }
      const reveal = rawEvent.card_revealed;
      if (!isPlainObject(reveal)) {
        continue;
      }
      const displayName = String(reveal.display_name ?? "");
      if (
        displayName.length === 0 ||
        !this._isFactionPublic(String(rawEvent.faction_id ?? ""))
      ) {
        continue;
      }
      result.push({
        faction_id: String(rawEvent.faction_id ?? ""),
        month: this._runState.month,
        card_revealed: {
          display_name: displayName,
          display_text: String(reveal.display_text ?? ""),
          art_key: String(reveal.art_key ?? ""),
          effect_text: String(reveal.effect_text ?? ""),
        },
        pollution_applied: toInt(rawEvent.pollution_applied, 0),
        discovered: Boolean(rawEvent.discovered),
      });
    }
    return result;
  }

  protected _hasDocumentedDarkContent(): boolean {
    if (this._contentDb === null) return false;
    const requiredHandlers = [
      "dark_shadow",
      "dark_silence",
      "dark_seed",
      "dark_echo",
      "dark_shell",
      "dark_name",
    ];
    const foundHandlers: Record<string, boolean> = {};
    for (const card of this._contentDb.getCardsByType(CardType.DARK)) {
      const handlerId = String(card.typeProfile.handler_id ?? "");
      if (requiredHandlers.includes(handlerId)) {
        foundHandlers[handlerId] = true;
      }
    }
    for (const handlerId of requiredHandlers) {
      if (!(handlerId in foundHandlers)) {
        return false;
      }
    }
    return true;
  }

  protected _unsupportedR3HandlerIds(): string[] {
    if (this._contentDb === null) return [];
    const supportedHandlers = [
      "",
      "default",
      "dark_shadow",
      "dark_silence",
      "dark_seed",
      "dark_echo",
      "dark_shell",
      "dark_name",
    ];
    const unsupported: string[] = [];
    for (const card of this._contentDb.getCardsByType(CardType.DARK)) {
      const handlerId = String(card.typeProfile.handler_id ?? "");
      if (!supportedHandlers.includes(handlerId) && !unsupported.includes(handlerId)) {
        unsupported.push(handlerId);
      }
    }
    unsupported.sort();
    return unsupported;
  }

  protected _stepStatus(publicRevealCount: number): Record<string, unknown>[] {
    return [
      { step: 0, status: "pending", owner: "R7_LineageService" },
      { step: 1, status: "done", owner: "ActionDeckService", objective: "pending_content" },
      { step: 2, status: "done_with_r3_detonations", public_reveal_count: publicRevealCount },
      { step: 3, status: "ready", owner: "PlacementService" },
      { step: 4, status: "existing_commands", owner: "PlacementService" },
      {
        step: 5,
        status: "immediate_r1_history_only",
        resolution_history_count: this._runState ? this._runState.resolutionHistory.length : 0,
      },
      { step: 6, status: "delegated", owner: "FactionDeckService.apply_pollution" },
      { step: 7, status: "done_once_in_month_batch", owner: "FactionDeckService" },
      { step: 8, status: "pending", owner: "R7_terminal_service" },
    ];
  }

  protected _getFlowState(): Record<string, unknown> {
    if (this._runState === null) return {};
    const value = this._runState.flags[FlowState.KEY_MONTH_FLOW];
    return isPlainObject(value) ? deepClone(value) : {};
  }

  protected _isReady(): boolean {
    return (
      this._contentDb !== null &&
      this._runState !== null &&
      this._actionDeckService !== null &&
      this._handService !== null &&
      this._factionDeckService !== null
    );
  }

  protected _failure(code: string): Record<string, unknown> {
    return {
      ok: false,
      code,
      month: this._runState !== null ? this._runState.month : 0,
    };
  }

  // Cross-service forwarding stubs
  beginFirstMonth(): Record<string, unknown> {
    return this.flow!.beginFirstMonth();
  }
  beginMonth(): Record<string, unknown> {
    return this.flow!.beginMonth();
  }
  _advanceAfterMonthReport(): Record<string, unknown> {
    return this.flow!._advanceAfterMonthReport();
  }
  _beginFactionMonth(): Record<string, unknown> {
    return this.flow!._beginFactionMonth();
  }
  _completeFactionMonth(
    factionIds: string[],
    publicReveals: Record<string, unknown>[],
    detonationsProcessed: number,
  ): Record<string, unknown> {
    return this.flow!._completeFactionMonth(factionIds, publicReveals, detonationsProcessed);
  }
  endMonth(): Record<string, unknown> {
    return this.flow!.endMonth();
  }
  _monthEndResult(
    closedMonth: number,
    eventPending: boolean,
    eventIds: string[],
    report: Record<string, unknown>,
    terminal: boolean,
  ): Record<string, unknown> {
    return this.flow!._monthEndResult(closedMonth, eventPending, eventIds, report, terminal);
  }
  respondMonthEvent(responseId: string, cardInstanceId = ""): Record<string, unknown> {
    return this.flow!.respondMonthEvent(responseId, cardInstanceId);
  }
  checkAgentDeath(closedMonth: number): Record<string, unknown> {
    return this.flow!.checkAgentDeath(closedMonth);
  }
  _settleMonthEnd(closedMonth: number): Record<string, unknown> {
    return this.flow!._settleMonthEnd(closedMonth);
  }
  _evaluateWorldWill(closedMonth: number): Record<string, unknown> {
    return this.flow!._evaluateWorldWill(closedMonth);
  }
  _concludeAccountCleared(closedMonth: number): Record<string, unknown> {
    return this.flow!._concludeAccountCleared(closedMonth);
  }
  _updateWorldWillThreat(closedMonth: number): void {
    this.flow!._updateWorldWillThreat(closedMonth);
  }
  _anyFactionCollapsed(): boolean {
    return this.flow!._anyFactionCollapsed();
  }
  evaluateMonthEnd(closedMonth: number): Record<string, unknown> {
    return this.flow!.evaluateMonthEnd(closedMonth);
  }
  _closeMonthEvents(closedMonth: number): Record<string, unknown> {
    return this.flow!._closeMonthEvents(closedMonth);
  }
  lockFaceUpIntervention(
    factionId: string,
    interventionId: string,
    cardInstanceId: string,
  ): Record<string, unknown> {
    return this.flow!.lockFaceUpIntervention(factionId, interventionId, cardInstanceId);
  }
  _generateMonthEvents(): Record<string, unknown>[] {
    return this.flow!._generateMonthEvents();
  }
  _eventTriggerMatches(definition: Record<string, unknown>): boolean {
    return this.flow!._eventTriggerMatches(definition);
  }
  _storedMonthEventStates(): Record<string, unknown>[] {
    return this.flow!._storedMonthEventStates();
  }
  _hasPendingMonthEvent(): boolean {
    return this.flow!._hasPendingMonthEvent();
  }
  _applyMonthEventEffects(
    effectRefs: unknown[],
    outcome: string,
    inlineEffects: Record<string, unknown>[],
    moneyCost: number,
    handCostInstanceIds: string[],
  ): Record<string, unknown> {
    return this.flow!._applyMonthEventEffects(
      effectRefs,
      outcome,
      inlineEffects,
      moneyCost,
      handCostInstanceIds,
    );
  }
  _removeEventHandCostCards(
    state: RunState,
    instanceIds: string[],
    reason: string,
  ): Record<string, unknown> {
    return this.flow!._removeEventHandCostCards(state, instanceIds, reason);
  }
  _eventHandCostInstances(acceptCost: Record<string, unknown>): string[] {
    return this.flow!._eventHandCostInstances(acceptCost);
  }
  _monthEventEffectContext(
    state: RunState,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    return this.flow!._monthEventEffectContext(state, factionService, handService, exposureService);
  }
  _allMonthEventInstancesConsumed(events: unknown[]): boolean {
    return this.flow!._allMonthEventInstancesConsumed(events);
  }
  _resolvePendingFaceUps(closedMonth: number): void {
    this.flow!._resolvePendingFaceUps(closedMonth);
  }
  _resolvePendingDarkSeeds(): void {
    this.flow!._resolvePendingDarkSeeds();
  }
  _nextMonthPreviewForCard(card: CardDefinition | null): Record<string, unknown> {
    return this.flow!._nextMonthPreviewForCard(card);
  }
  _nextMonthEffectRefsForCard(card: CardDefinition | null): string[] {
    return this.flow!._nextMonthEffectRefsForCard(card);
  }
  _interventionEffectRefsForCard(card: CardDefinition | null): string[] {
    return this.flow!._interventionEffectRefsForCard(card);
  }
  _faceUpEffectRefs(card: CardDefinition | null, effectKey: string): string[] {
    return this.flow!._faceUpEffectRefs(card, effectKey);
  }
  _propagateCollapses(): Record<string, unknown> {
    return this.flow!._propagateCollapses();
  }
  _adjacentFactionIds(factionId: string): string[] {
    return this.flow!._adjacentFactionIds(factionId);
  }
  _buildMonthReport(closedMonth: number, terminal: boolean): Record<string, unknown> {
    return this.flow!._buildMonthReport(closedMonth, terminal);
  }
  _worldWillView(): Record<string, unknown> {
    return this.flow!._worldWillView();
  }
  concludeEnding(closedMonth: number, endingId: string): Record<string, unknown> {
    return this.flow!.concludeEnding(closedMonth, endingId);
  }
  _moveUnspentActionsToDiscard(): void {
    this.flow!._moveUnspentActionsToDiscard();
  }
  _consumeCommittedActions(): void {
    this.flow!._consumeCommittedActions();
  }
  _consumeDueFaceUpEffects(
    state: RunState | null,
    targetMonth: number,
    effectResolver: EffectResolver | null,
    factionService: FactionDeckService | null,
    handService: HandService | null,
    exposureService: ExposureService | null,
  ): Record<string, unknown> {
    return this.flow!._consumeDueFaceUpEffects(
      state,
      targetMonth,
      effectResolver,
      factionService,
      handService,
      exposureService,
    );
  }
  _preflightBatches(factionIds: string[], batchMonth = -1): Record<string, unknown> {
    return this.flow!._preflightBatches(factionIds, batchMonth);
  }
  _resolvePendingDetonations(advanceRevision: boolean): Record<string, unknown> {
    return this.flow!._resolvePendingDetonations(advanceRevision);
  }
  _retryDarkResolutionRecovery(): Record<string, unknown> {
    return this.flow!._retryDarkResolutionRecovery();
  }
  _hasDarkResolutionRecovery(): boolean {
    return this.flow!._hasDarkResolutionRecovery();
  }
  getStatus(): Record<string, unknown> {
    return this.flow!.getStatus();
  }
  getMonthSummary(): Record<string, unknown> {
    return this.flow!.getMonthSummary();
  }
  _visiblePendingEvents(): Record<string, unknown>[] {
    return this.flow!._visiblePendingEvents();
  }
  getContentReadiness(): Record<string, unknown> {
    return this.flow!.getContentReadiness();
  }
}

void asArray;
