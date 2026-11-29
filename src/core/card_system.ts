// Source: Myriad_Ruin/src/cards/card_system.gd

import { DEFAULT_MANIFEST_PATH, createBundledContentSource } from "./app/bundled_content";
import { CommandFinalizer } from "./commands/command_finalizer";
import { CommandResult } from "./commands/command_result";
import { FactionInsertPositionQuery } from "./commands/faction_insert_position_query";
import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "./config/port_options";
import { CardType } from "./content/card_context_enum";
import type { CardDefinition } from "./content/card_definition";
import type { ContentDB } from "./content/content_db";
import { ContentLoadResult } from "./content/content_load_result";
import { ContentLoader } from "./content/content_loader";
import type { ContentSource } from "./content/content_source";
import type { EndingDefinition } from "./content/ending_definition";
import type { FactionDeckDefinition } from "./content/faction_deck_definition";
import type { LineageDefinition } from "./content/lineage_definition";
import type { PlacementTargetDefinition } from "./content/placement_target_definition";
import { RankDefinition } from "./content/rank_definition";
import { RuleConfig } from "./content/rule_config";
import { deepClone } from "./gdcompat";
import { RngStream } from "./rng/rng_stream";
import { ActionDeckService } from "./rules/action_deck_service";
import { ConditionEvaluator } from "./rules/conditions/condition_evaluator";
import { CostPolicy } from "./rules/cost_policy";
import { InterestService } from "./rules/economy/interest_service";
import { SanctumWitnessService } from "./rules/economy/sanctum_witness_service";
import { BLineTakeoverService } from "./rules/endgame/b_line_takeover_service";
import { EndgameActionService } from "./rules/endgame/endgame_action_service";
import { NonAttackService } from "./rules/endgame/non_attack_service";
import { CardErrorCodes } from "./rules/error_codes";
import { ExposureService } from "./rules/exposure_service";
import { DarkCardRulesService } from "./rules/faction/dark_card_rules_service";
import { FactionCardHandler } from "./rules/faction/faction_card_handler";
import { FactionCardResolver } from "./rules/faction/faction_card_resolver";
import { FactionContestService } from "./rules/faction/faction_contest_service";
import { FactionDeckService } from "./rules/faction/faction_deck_service";
import { FactionIntelService } from "./rules/faction/faction_intel_service";
import { FactionOperationService } from "./rules/faction/faction_operation_service";
import { HandService } from "./rules/hand_service";
import { MonthFlowService } from "./rules/month_flow/month_flow_service";
import { PlacementService } from "./rules/placement_service";
import { RankService } from "./rules/rank/rank_service";
import { CheckExecutor } from "./rules/resolution/check_executor";
import { EffectResolver } from "./rules/resolution/effect_resolver";
import { StageService } from "./rules/stage/stage_service";
import { VisionService } from "./rules/vision/vision_service";
import { CardInstance } from "./state/card_instance";
import type { FactionDeckEntry } from "./state/faction_deck_entry";
import type { FactionDeckState } from "./state/faction_deck_state";
import { FlowState } from "./state/flow_state";
import { RankState } from "./state/rank_state";
import { RunState } from "./state/run_state";
import { ValidationResult } from "./state/validation_result";
import type { CardSnapshot } from "./view/card_snapshot";
import type { CardView } from "./view/card_view";
import { FactionDeckQuery } from "./view/faction_deck_query";
import { FactionDeckView } from "./view/faction_deck_view";
import type { InsertPositionView } from "./view/insert_position_view";
import { PlacementPreview } from "./view/placement_preview";
import { PlacementQuery } from "./view/placement_query";
import { SnapshotBuilder } from "./view/snapshot_builder";
import type { TargetView } from "./view/target_view";

export class CardSystem {
  static readonly DEFAULT_ROOT_SEED = 1;

  private _contentDb: ContentDB | null = null;
  private _runState: RunState | null = null;
  private _actionDeckService: ActionDeckService | null = null;
  private _handService: HandService | null = null;
  private _exposureService: ExposureService | null = null;
  private _visionService: VisionService | null = null;
  private _placementService: PlacementService | null = null;
  private _checkExecutor = new CheckExecutor();
  private _effectResolver: EffectResolver | null = null;
  private _factionDeckService: FactionDeckService | null = null;
  private _monthFlowService: MonthFlowService | null = null;
  private _darkCardRulesService: DarkCardRulesService | null = null;
  private _factionCardResolver = new FactionCardResolver();
  private _snapshotBuilder = new SnapshotBuilder();
  private _portOptions: PortBehaviorOptions;

  constructor(portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS) {
    this._portOptions = portOptions;
  }

  getPortOptions(): PortBehaviorOptions {
    return this._portOptions;
  }

  getContentDb(): ContentDB | null {
    return this._contentDb;
  }

  getActionDeckService(): ActionDeckService | null {
    return this._actionDeckService;
  }

  getHandService(): HandService | null {
    return this._handService;
  }

  getExposureService(): ExposureService | null {
    return this._exposureService;
  }

  getPlacementService(): PlacementService | null {
    return this._placementService;
  }

  getFactionDeckService(): FactionDeckService | null {
    return this._factionDeckService;
  }

  getMonthFlowService(): MonthFlowService | null {
    return this._monthFlowService;
  }

  getDarkCardRulesService(): DarkCardRulesService | null {
    return this._darkCardRulesService;
  }

  getEffectResolver(): EffectResolver | null {
    return this._effectResolver;
  }

  getSnapshotBuilder(): SnapshotBuilder {
    return this._snapshotBuilder;
  }

  loadContent(
    manifestPath: string = DEFAULT_MANIFEST_PATH,
    source: ContentSource | null = null,
  ): ContentLoadResult {
    const loader = new ContentLoader(source ?? createBundledContentSource());
    const result = loader.loadFromManifest(manifestPath);
    if (!result.ok) {
      return result;
    }
    this._contentDb = result.db;
    this._runState = null;
    this._actionDeckService = null;
    this._handService = null;
    this._exposureService = null;
    this._placementService = null;
    this._effectResolver = null;
    this._factionDeckService = null;
    this._monthFlowService = null;
    this._darkCardRulesService = null;
    return result;
  }

  _startNewRun(
    rootSeed: number = CardSystem.DEFAULT_ROOT_SEED,
    lineageId = "",
    factionId = "",
  ): CommandResult {
    if (this._contentDb === null || !this._contentDb.isLoaded()) {
      const unavailable = CommandResult.failure(CardErrorCodes.CONTENT_NOT_LOADED, {});
      unavailable.snapshot = this.getSnapshot();
      return unavailable;
    }
    let lineage: LineageDefinition | null = null;
    if (lineageId.length > 0) {
      lineage = this._contentDb.getLineage(lineageId);
      if (lineage === null) {
        const missing = CommandResult.failure(CardErrorCodes.LINEAGE_NOT_FOUND, {
          lineage_id: lineageId,
        });
        CommandFinalizer.finalize(missing, this._runState, this.getSnapshot());
        return missing;
      }
    }
    const rule = this._contentDb.getRuleConfig();
    this._runState = new RunState(rule, 1, rootSeed);
    this._visionService = new VisionService(this._runState, rule);
    if (lineage !== null) {
      this._runState.setInitialAttributes(lineage.attributes);
      const originFaction =
        factionId.length > 0 ? factionId : lineage.initialUnlockedFaction;
      if (originFaction.length > 0) {
        this._visionService.initializeOrigin(originFaction);
        this._visionService.revealLegacy(originFaction);
        const unlockedFactions = deepClone(
          (this._runState.flags[FlowState.KEY_UNLOCKED_FACTIONS] as Record<string, unknown>) ?? {},
        );
        unlockedFactions[originFaction] = true;
        this._runState.flags[FlowState.KEY_UNLOCKED_FACTIONS] = unlockedFactions;
      }
    }
    this._runState.lineageId = lineageId;
    this._runState.month = 1;
    this._runState.setPhase(RunState.PHASE_PLACEMENT);
    this._handService = new HandService(this._runState, this._contentDb);
    for (const targetDefinition of this._contentDb.getTargets()) {
      this._runState.ensureTarget(targetDefinition.id);
    }
    this._actionDeckService = new ActionDeckService(
      this._contentDb,
      this._runState.getRngStream("action_deck"),
      this._handService,
    );
    this._actionDeckService.startActionDeck(this._runState);
    const drawCount =
      rule !== null ? rule.actionCardsDrawnPerMonth : new RuleConfig().actionCardsDrawnPerMonth;
    this._checkExecutor = new CheckExecutor(rule);
    const drawn = this._actionDeckService.drawToHand(this._runState, drawCount);
    if (lineage !== null && lineage.openingDarkCard) {
      this._acquireOpeningDarkCard();
    }
    this._runState.advanceRevision();
    const drawnIds: string[] = [];
    for (const instance of drawn) {
      drawnIds.push(instance.instanceId);
    }
    this._runState.recordEvent("run_started", {
      month: this._runState.month,
      hand_size: this._runState.hand.length,
      target_count: Object.keys(this._runState.targets).length,
    });
    this._runState.recordEvent("action_cards_drawn", {
      count: drawnIds.length,
      instance_ids: drawnIds,
    });
    this._wireDomainServices(rule);
    this._factionDeckService!.initializeDecks();
    if (lineage !== null) {
      this._applyLineageStances(lineage);
    }
    const result = CommandResult.success(
      this._runState.revision,
      this._runState.eventLog.getEvents(),
    );
    result.snapshot = this.getSnapshot();
    if (lineageId.length > 0 && lineage !== null) {
      const lineageEvent = this._runState.recordEvent("lineage_documented_placeholder", {
        lineage_id: lineageId,
        display_name: lineage.displayName,
        status: "documented_placeholder",
      });
      result.events.push(lineageEvent);
    }
    return result;
  }

  restoreRunState(
    data: Record<string, unknown>,
    manifestPath: string = DEFAULT_MANIFEST_PATH,
    source: ContentSource | null = null,
  ): CommandResult {
    if (this._contentDb === null || !this._contentDb.isLoaded()) {
      const loadResult = this.loadContent(manifestPath, source);
      if (!loadResult.ok) {
        return CommandResult.failure(CardErrorCodes.CONTENT_NOT_LOADED, {
          issues: loadResult.errors.map((e) => ({ code: e.code, path: e.file })),
        });
      }
    }
    const rule = this._contentDb!.getRuleConfig();
    this._runState = RunState.fromDictionary(data, rule);
    this._visionService = new VisionService(this._runState, rule);
    this._handService = new HandService(this._runState, this._contentDb);
    this._actionDeckService = new ActionDeckService(
      this._contentDb,
      this._runState.getRngStream("action_deck"),
      this._handService,
    );
    this._checkExecutor = new CheckExecutor(rule);
    this._wireDomainServices(rule);
    const result = CommandResult.success(this._runState.revision, []);
    result.snapshot = this.getSnapshot();
    return result;
  }

  private _wireDomainServices(rule: RuleConfig | null): void {
    this._exposureService = new ExposureService(this._runState, rule);
    this._placementService = new PlacementService(
      this._contentDb,
      this._runState,
      this._exposureService,
      this._handService,
      this._portOptions,
    );
    this._factionDeckService = new FactionDeckService(this._contentDb, this._runState);
    this._placementService.setFactionDeckService(this._factionDeckService);
    this._effectResolver = new EffectResolver(this._contentDb, this._factionDeckService);
    this._placementService.setResolutionServices(this._checkExecutor, this._effectResolver);
    this._darkCardRulesService = new DarkCardRulesService(
      this._contentDb,
      this._runState,
      this._placementService,
      this._factionDeckService,
      this._exposureService,
    );
    this._monthFlowService = new MonthFlowService(
      this._contentDb,
      this._runState,
      this._actionDeckService,
      this._handService,
      this._factionDeckService,
      this._darkCardRulesService,
      this._portOptions,
    );
  }

  private _acquireOpeningDarkCard(): boolean {
    if (this._runState === null || this._contentDb === null || this._handService === null) {
      return false;
    }
    if (!this._handService.enforceHandLimit(HandService.HandType.DARK).ok) {
      return false;
    }
    const darkPool = this._contentDb.getCardsByType(CardType.DARK);
    if (darkPool.length === 0) {
      return false;
    }
    let acquisitionRng = this._runState.getRngStream("dark_acquisition");
    if (acquisitionRng === null) {
      acquisitionRng = new RngStream(this._runState.rootSeed, "dark_acquisition");
      this._runState.rngStreams.dark_acquisition = acquisitionRng;
    }
    const selectedIndex = acquisitionRng.randiRange(0, darkPool.length - 1);
    const selectedCard = darkPool[selectedIndex];
    if (!selectedCard) {
      return false;
    }
    const instance = CardInstance.create(
      this._runState.allocateInstanceId(),
      selectedCard.id,
      RunState.OWNER_PLAYER,
      this._runState.month,
      "dark_acquisition",
    );
    this._runState.addInstance(instance);
    this._runState.addToHand(instance.instanceId);
    instance.zone = CardInstance.ZONE_HAND;
    instance.state = CardInstance.STATE_IDLE;
    this._runState.recordEvent("hand_card_added", {
      instance_id: instance.instanceId,
      reason: "dark_acquisition",
    });
    return true;
  }

  private _applyLineageStances(lineage: LineageDefinition): void {
    if (this._runState === null) return;
    for (const [factionId, stance] of Object.entries(lineage.initialStance)) {
      const deckState = this._runState.getFactionDeck(factionId);
      if (deckState !== null) {
        deckState.stance = String(stance);
      }
    }
  }

  getMonthFlowStatus(): Record<string, unknown> {
    return this._monthFlowService !== null
      ? this._monthFlowService.getStatus()
      : { active: false };
  }

  getMonthSummary(): Record<string, unknown> {
    return this._monthFlowService !== null
      ? this._monthFlowService.getMonthSummary()
      : { active: false };
  }

  getSnapshot(): CardSnapshot {
    return this._snapshotBuilder.build(this._runState, this._contentDb, this._factionDeckService);
  }

  getRuleConfig(): RuleConfig {
    return this._contentDb !== null ? (this._contentDb.getRuleConfig() ?? new RuleConfig()) : new RuleConfig();
  }

  getHandCount(): number {
    return this._handService !== null ? this._handService.getHandCount() : 0;
  }

  canAddHandCard(instanceId: string, reason: string): ValidationResult {
    if (this._handService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return ValidationResult.failure(code, { instance_id: instanceId, reason });
    }
    return this._handService.canAdd(instanceId, reason);
  }

  enforceHandLimit(handType: number): ValidationResult {
    if (this._handService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return ValidationResult.failure(code, { hand_type: handType });
    }
    return this._handService.enforceHandLimit(handType);
  }

  getHandView(): CardView[] {
    return this._snapshotBuilder.buildHand(this._runState, this._contentDb);
  }

  getTargetViews(instanceId: string): TargetView[] {
    if (this._placementService === null) {
      return [];
    }
    return new PlacementQuery(this._contentDb, this._runState, this._placementService).targetsFor(
      instanceId,
    );
  }

  getFactionDeckView(factionId: string): FactionDeckView {
    if (this._factionDeckService === null) {
      const view = new FactionDeckView();
      view.factionId = factionId;
      return view;
    }
    return new FactionDeckQuery(this._contentDb, this._runState, this._factionDeckService).view(
      factionId,
    );
  }

  getRankDefinition(factionId: string, tierId: string) {
    if (this._contentDb === null) return null;
    return this._contentDb.getRankDefinition(factionId, tierId);
  }

  getEvidenceView(): Record<string, unknown> {
    if (this._runState === null) {
      return { count: 0, required: 0, retire_requested: false };
    }
    const required =
      this._runState.ruleConfig !== null ? this._runState.ruleConfig.retirementEvidenceRequired : 0;
    return {
      count: this._runState.endgame.evidenceIds().length,
      required,
      retire_requested: this._runState.flow.retireRequested(),
    };
  }

  getFactionActionView(factionId: string, targetId: string): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) {
      return {};
    }
    const operation = new FactionOperationService(
      this._runState,
      this._factionDeckService,
      new FactionContestService(this._runState, this._factionDeckService),
    );
    const target = this._runState.getFactionDeck(targetId);
    const attacker = this._runState.getFactionDeck(factionId);
    const canContest =
      target !== null && !target.collapsed && attacker !== null && !attacker.collapsed;
    const canAnnex =
      canContest && attacker.pollution >= 70 && target.pollution >= 70;
    const tier = this._runState.ranks.tier(factionId);
    const industryCost =
      this._runState.ruleConfig !== null ? this._runState.ruleConfig.industryEstablishMoneyCost : 50;
    const isOrigin = this._runState.vision.originFaction() === factionId;
    const canPayTraining = CostPolicy.validateCost(this._runState, this._contentDb, 1, 0, 0).ok;
    const canGatherOk = new FactionIntelService(this._runState, this._contentDb).canGather(
      factionId,
    ).ok;
    const canInfiltrateOk = operation.canPerform(FactionOperationService.OP_INFILTRATE, targetId).ok;
    const canTearOk = operation.canPerform(FactionOperationService.OP_TEAR, targetId).ok;
    const canDefectOk = operation.canPerform(FactionOperationService.OP_DEFECT, targetId).ok;

    return {
      is_origin_faction: isOrigin,
      can_intel: Boolean(canGatherOk) && canPayTraining,
      can_exercise: isOrigin && canPayTraining,
      can_read: isOrigin && canPayTraining,
      can_meditate: isOrigin && canPayTraining,
      can_socialize:
        isOrigin && canPayTraining && this._runState.player.canAfford(1),
      target_faction_id: targetId,
      can_raid: canContest,
      can_purge: canContest,
      can_annex: canAnnex,
      can_infiltrate: Boolean(canInfiltrateOk),
      can_tear: Boolean(canTearOk),
      can_defect: Boolean(canDefectOk),
      can_establish_industry:
        tier >= RankState.TIER_VERMILION &&
        !this._runState.industry.hasIndustry(factionId) &&
        this._runState.player.canAfford(industryCost),
      industry_cost: industryCost,
      can_tame_dragon:
        !this._runState.endgame.dragonTamed() &&
        this._runState.player.attribute("immortal_art") >=
          EndgameActionService.DRAGON_REQUIRED_IMMORTAL_ART &&
        this._runState.month >= EndgameActionService.DRAGON_REQUIRED_MONTH,
      can_expose_truth:
        !this._runState.endgame.truthExposed() &&
        this._runState.endgame.evidenceIds().length >=
          EndgameActionService.TRUTH_REQUIRED_EVIDENCE,
      can_glance:
        !this._runState.endgame.glanceUsed() &&
        !this._runState.isRunEnded() &&
        this._runState.worldStage === StageService.LATE,
      can_counter_takeover:
        this._runState.endgame.takeoverPressure() > 0 &&
        (this._runState.endgame.evidenceIds().length >=
          BLineTakeoverService.COUNTER_EVIDENCE_REQUIRED ||
          this._runState.player.attribute("reputation") >=
            BLineTakeoverService.COUNTER_REPUTATION_REQUIRED),
    };
  }

  getSanctumView(): Record<string, unknown> {
    if (this._runState === null) {
      return { active: false, witness_segments: 0 };
    }
    return new SanctumWitnessService(this._runState).view();
  }

  getRankBranchView(factionId: string): Record<string, unknown> {
    if (this._runState === null || this._contentDb === null) {
      return {
        tier_id: "white",
        completed: 0,
        required: 0,
        branches: [],
        promote_cost: {},
        can_promote: false,
      };
    }
    const tierId = RankDefinition.TIER_IDS[this._runState.ranks.tier(factionId)] ?? "white";
    const definition = this._contentDb.getRankDefinition(factionId, tierId);
    const rankService = new RankService(this._runState, this._contentDb);
    const completed = rankService.completedForTier(factionId, tierId);
    const evaluator = new ConditionEvaluator(this._runState);
    const branches: Record<string, unknown>[] = [];
    let claimBranchId = "";
    for (const branch of this._contentDb.getBranchDefinitionsFor(factionId, tierId)) {
      const verdict = evaluator.matches(branch.condition);
      const branchCompleted = this._runState.ranks.hasBranch(factionId, branch.id);
      const conditionMet = Boolean(verdict.ok);
      const claimable =
        branch.completion === "claim" && !branchCompleted && conditionMet;
      if (claimable && claimBranchId.length === 0) {
        claimBranchId = branch.id;
      }
      branches.push({
        id: branch.id,
        tier_id: branch.tierId,
        kind: branch.kind,
        display_name: branch.displayName,
        description: branch.description,
        completion: branch.completion,
        completed: branchCompleted,
        condition_met: conditionMet,
        claimable,
        condition_reason: String(verdict.reason ?? ""),
      });
    }
    const required = definition !== null ? definition.requiredBranches : 0;
    const cost = definition !== null ? deepClone(definition.upgradeCost) : {};
    const moneyCost = Number(cost.money ?? 0) | 0;
    const specialCost = Number(cost.special_item ?? 0) | 0;
    const hasSpecial =
      specialCost <= 0 || this._runState.items.findSpecial(factionId).length > 0;
    const canPromote =
      definition !== null &&
      completed >= required &&
      this._runState.player.canAfford(moneyCost) &&
      hasSpecial &&
      this._runState.ranks.tier(factionId) < RankDefinition.MAX_TIER_INDEX;
    return {
      tier_id: tierId,
      completed,
      required,
      branches,
      claim_branch_id: claimBranchId,
      can_complete_branch: claimBranchId.length > 0,
      promote_cost: cost,
      can_promote: canPromote,
      max_tier_reached: this._runState.ranks.tier(factionId) >= RankDefinition.MAX_TIER_INDEX,
    };
  }

  getNonAttackView(): Record<string, unknown> {
    if (this._runState === null) {
      return {};
    }
    return new NonAttackService(this._runState, this._contentDb).view();
  }

  peekNextFactionCard(factionId: string): FactionDeckEntry | null {
    return this._factionDeckService !== null ? this._factionDeckService.peekNext(factionId) : null;
  }

  getFactionInsertPositions(factionId: string, instanceId = ""): InsertPositionView[] {
    return new FactionInsertPositionQuery(
      this._runState,
      this._contentDb,
      this._placementService,
      this._factionDeckService,
      this._darkCardRulesService,
    ).positions(factionId, instanceId);
  }

  validateDarkInsertBand(factionId: string, position: number): ValidationResult {
    if (this._darkCardRulesService === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED, {
        faction_id: factionId,
        position,
      });
    }
    return this._darkCardRulesService.validateInsertBand(factionId, position);
  }

  canInsertFactionCard(
    factionId: string,
    instanceId: string,
    position: number,
  ): ValidationResult {
    if (this._placementService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return ValidationResult.failure(code, {
        faction_id: factionId,
        instance_id: instanceId,
        position,
      });
    }
    return this._placementService.validate(
      instanceId,
      `target.faction_deck.${factionId}`,
      position,
    );
  }

  previewCommit(instanceId: string, targetId: string): PlacementPreview {
    if (this._placementService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return PlacementPreview.failure(code, targetId);
    }
    return new PlacementQuery(this._contentDb, this._runState, this._placementService).preview(
      instanceId,
      targetId,
    );
  }

  canReturnToHand(instanceId: string): ValidationResult {
    if (this._placementService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return ValidationResult.failure(code, { instance_id: instanceId });
    }
    return this._placementService.validateReturnToHand(instanceId);
  }

  canRelocate(instanceId: string, targetId: string): ValidationResult {
    if (this._placementService === null) {
      const code =
        this._contentDb === null ? CardErrorCodes.CONTENT_NOT_LOADED : CardErrorCodes.RUN_NOT_STARTED;
      return ValidationResult.failure(code, { instance_id: instanceId, target_id: targetId });
    }
    return this._placementService.validateRelocation(instanceId, targetId);
  }

  registerFactionCardHandler(handlerId: string, handler: FactionCardHandler | null): void {
    this._factionCardResolver.getRegistry().register(handlerId, handler);
  }

  getContentRevision(): number {
    return this._contentDb !== null ? this._contentDb.getContentRevision() : 0;
  }

  isContentLoaded(): boolean {
    return this._contentDb !== null && this._contentDb.isLoaded();
  }

  isRunStarted(): boolean {
    return this._runState !== null;
  }

  getPlacementTargetDefinitions(): PlacementTargetDefinition[] {
    return this._contentDb !== null ? this._contentDb.getTargets() : [];
  }

  getFactionDeckDefinitions(): FactionDeckDefinition[] {
    return this._contentDb !== null ? this._contentDb.getFactionDeckDefinitions() : [];
  }

  getCardDefinition(cardId: string): CardDefinition | null {
    return this._contentDb !== null ? this._contentDb.getCard(cardId) : null;
  }

  getEffect(effectId: string): Record<string, unknown> {
    return this._contentDb !== null ? this._contentDb.getEffect(effectId) : {};
  }

  getEndingDefinition(endingId: string): EndingDefinition | null {
    return this._contentDb !== null ? this._contentDb.getEnding(endingId) : null;
  }

  getRunState(): RunState | null {
    return this._runState;
  }

  getVisionService(): VisionService | null {
    return this._visionService;
  }

  getCardDefinitionView(cardId: string): CardView {
    return this._snapshotBuilder.buildDefinitionView(this.getCardDefinition(cardId));
  }

  getFactionDeckState(factionId: string): FactionDeckState | null {
    return this._runState !== null ? this._runState.getFactionDeck(factionId) : null;
  }

  getFactionPendingShellCount(factionId: string): number {
    if (this._factionDeckService === null) return 0;
    return this._factionDeckService.countPendingDarkByHandler(
      factionId,
      FactionDeckService.SHELL_HANDLER_ID,
    );
  }

  getRunFlag(key: string, defaultValue: unknown = null): unknown {
    return this._runState !== null ? this._runState.getFlag(key, defaultValue) : defaultValue;
  }

  getInterestView(): Record<string, unknown> {
    return new InterestService(this._runState).view();
  }

  getWorldWill(): Record<string, unknown> {
    const worldWill = this.getRunFlag(FlowState.KEY_WORLD_WILL, {});
    if (typeof worldWill === "object" && worldWill !== null && !Array.isArray(worldWill)) {
      const dict = worldWill as Record<string, unknown>;
      if (Object.keys(dict).length > 0) {
        return {
          active: true,
          deadline_month: Number(dict.deadline_month ?? 0) | 0,
        };
      }
    }
    return { active: false, deadline_month: 0 };
  }

  getEventLogEvents(): Record<string, unknown>[] {
    return this._runState !== null ? this._runState.eventLog.getEvents() : [];
  }

  hasRunState(): boolean {
    return this._runState !== null;
  }
}
