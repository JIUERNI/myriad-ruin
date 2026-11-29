// Source: Myriad_Ruin/src/cards/view/snapshot_builder.gd

import { TargetKind } from "../content/card_context_enum";
import type { CardDefinition } from "../content/card_definition";
import type { ContentDB } from "../content/content_db";
import { ContentUtils } from "../content/content_utils";
import type { RuleConfig } from "../content/rule_config";
import { asDict, deepClone } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import { FactionDeckService } from "../rules/faction/faction_deck_service";
import { CardInstance } from "../state/card_instance";
import type { ExposureLedger } from "../state/exposure_ledger";
import type { FactionDeckState } from "../state/faction_deck_state";
import { FlowState } from "../state/flow_state";
import type { RunState } from "../state/run_state";
import { CardSnapshot } from "./card_snapshot";
import { CardView } from "./card_view";
import { ExposureView } from "./exposure_view";
import { FactionDeckQuery } from "./faction_deck_query";
import { FactionDeckView } from "./faction_deck_view";
import { TargetView } from "./target_view";

export class SnapshotBuilder {
  build(
    runState: RunState | null,
    contentDb: ContentDB | null,
    factionDeckService: FactionDeckService | null = null,
  ): CardSnapshot {
    const snapshot = new CardSnapshot();
    if (contentDb !== null) {
      snapshot.contentRevision = contentDb.getContentRevision();
    }
    if (runState === null) {
      return snapshot;
    }
    snapshot.revision = runState.revision;
    snapshot.month = runState.month;
    snapshot.phase = runState.phase;
    snapshot.hand = this.buildHand(runState, contentDb);
    snapshot.targets = this.buildTargetViews(runState, contentDb);
    snapshot.exposure = this.buildExposureView(runState, contentDb);
    snapshot.actionBudget = runState.actionBudget;
    snapshot.erosion = deepClone(runState.erosion);
    snapshot.actionDrawCount = runState.actionDrawPile.length;
    snapshot.actionDiscardCount = runState.actionDiscardPile.length;
    snapshot.money = runState.money;
    snapshot.attributes = deepClone(runState.attributes);
    snapshot.clueCount = runState.clueCount;
    snapshot.falseClueCount = runState.falseClueCount;
    snapshot.contactGrants = runState.contactGrants;
    snapshot.rumorCount = runState.rumorCount;
    snapshot.unlockedFactions = deepClone(asDict(runState.flags[FlowState.KEY_UNLOCKED_FACTIONS]));
    if (runState.vision !== null) {
      for (const factionId of runState.vision.visibleFactions(runState.month)) {
        snapshot.unlockedFactions[factionId] = true;
      }
    }
    snapshot.resolutions = deepClone(runState.resolutionHistory);
    snapshot.factionDecks = this._buildFactionDeckViews(runState, contentDb, factionDeckService);
    return snapshot;
  }

  buildHand(runState: RunState | null, contentDb: ContentDB | null): CardView[] {
    const result: CardView[] = [];
    if (runState === null) {
      return result;
    }
    for (const instanceId of runState.hand) {
      const instance = runState.getInstance(instanceId);
      const view = this.buildCardView(instance, contentDb);
      if (view !== null) {
        result.push(view);
      }
    }
    return result;
  }

  buildCardView(instance: CardInstance | null, contentDb: ContentDB | null): CardView | null {
    if (instance === null) {
      return null;
    }
    const definition = contentDb !== null ? contentDb.getCard(instance.definitionId) : null;
    const view = this.buildDefinitionView(definition);
    view.instanceId = instance.instanceId;
    view.definitionId = instance.definitionId;
    view.effectText = definition !== null ? definition.playerEffectText() : "";
    view.zone = instance.zone;
    view.state = instance.state;
    view.placementTargetId = instance.placementTargetId;
    if (instance.zone === CardInstance.ZONE_HAND && instance.state === CardInstance.STATE_IDLE) {
      view.affordances.push("place");
    } else if (instance.zone === CardInstance.ZONE_TARGET) {
      view.affordances.push("placed");
    }
    return view;
  }

  buildDefinitionView(definition: CardDefinition | null): CardView {
    const view = new CardView();
    if (definition === null) {
      return view;
    }
    view.type = ContentUtils.cardTypeToString(definition.type);
    view.subtype = definition.subtype;
    view.titleKey = definition.titleKey;
    view.textKey = definition.textKey;
    view.displayName = String(definition.metadata.display_name ?? definition.id);
    view.displayText = String(definition.metadata.display_text ?? "");
    view.artKey = definition.artKey;
    view.actionCardCost = definition.actionCardCost;
    view.actionSlotCost = definition.actionSlotCost;
    view.moneyCost = definition.moneyCost;
    view.exposureHint = definition.exposureOnInsert + definition.exposureOnResolve;
    view.faceUp = definition.faceUp;
    const useEffects = Array.isArray(definition.typeProfile.use_effects)
      ? definition.typeProfile.use_effects
      : [];
    for (const rawEffect of useEffects) {
      view.useEffects.push(String(rawEffect));
    }
    view.tags.push(...definition.tags);
    return view;
  }

  buildTargetViews(runState: RunState | null, contentDb: ContentDB | null): TargetView[] {
    const result: TargetView[] = [];
    if (runState === null || contentDb === null) {
      return result;
    }
    for (const definition of contentDb.getTargets()) {
      const view = new TargetView();
      view.targetId = definition.id;
      view.kind = ContentUtils.targetKindToString(definition.kind);
      view.labelKey = definition.labelKey;
      view.ownerId = definition.ownerId;
      view.subId = definition.subId;
      view.capacity = definition.capacity;
      view.resolutionTiming = ContentUtils.resolutionTimingToString(definition.resolutionTiming);
      const state = runState.getTargetState(definition.id);
      if (state === null) {
        view.available = false;
        view.lockReason = CardErrorCodes.TARGET_NOT_FOUND;
      } else {
        if (definition.kind !== TargetKind.FACTION_DECK) {
          view.occupiedBy.push(...state.occupiedBy);
        }
        if (
          definition.ownerId.startsWith("node.") &&
          runState.flow.isLocationClosed(definition.ownerId.slice("node.".length), runState.month)
        ) {
          view.available = false;
          view.lockReason = CardErrorCodes.LOCATION_CLOSED;
        } else if (state.locked) {
          view.available = false;
          view.lockReason =
            state.lockReason.length > 0 ? state.lockReason : CardErrorCodes.TARGET_LOCKED;
        } else if (
          definition.kind !== TargetKind.FACTION_DECK &&
          definition.capacity > 0 &&
          state.occupiedCount() >= definition.capacity
        ) {
          view.available = false;
          view.lockReason =
            definition.kind === TargetKind.SLOT
              ? CardErrorCodes.SLOT_OCCUPIED
              : CardErrorCodes.TARGET_FULL;
        } else {
          view.available = true;
        }
      }
      result.push(view);
    }
    return result;
  }

  buildExposureView(runState: RunState | null, contentDb: ContentDB | null): ExposureView {
    const view = new ExposureView();
    const rule = contentDb !== null ? contentDb.getRuleConfig() : null;
    if (runState === null) {
      view.nextThreshold = rule !== null ? rule.exposureDangerThreshold : 0;
      return view;
    }
    const ledger = runState.exposure;
    view.total = ledger.total;
    view.monthDelta = ledger.monthDelta;
    view.multiplier = ledger.multiplier;
    view.entries = ledger.getEntriesForMonth(runState.month);
    view.nextThreshold = this._nextThreshold(ledger, rule);
    return view;
  }

  private _buildFactionDeckViews(
    runState: RunState | null,
    contentDb: ContentDB | null,
    factionDeckService: FactionDeckService | null,
  ): FactionDeckView[] {
    const result: FactionDeckView[] = [];
    if (runState === null) {
      return result;
    }
    if (factionDeckService !== null) {
      const query = new FactionDeckQuery(contentDb, runState, factionDeckService);
      for (const state of runState.getFactionDecks()) {
        result.push(query.view(state.factionId));
      }
      return result;
    }
    for (const state of runState.getFactionDecks()) {
      result.push(this._buildBasicFactionDeckView(state, contentDb));
    }
    return result;
  }

  private _buildBasicFactionDeckView(
    state: FactionDeckState,
    contentDb: ContentDB | null,
  ): FactionDeckView {
    const view = new FactionDeckView();
    view.factionId = state.factionId;
    view.remainingCount = state.queue.length;
    view.playedCount = state.played.length;
    view.power = state.power;
    view.pollution = state.pollution;
    view.alert = state.alert;
    view.stance = state.stance;
    view.pendingDarkCount = FactionDeckService.countPendingDark(state.queue);
    FactionDeckQuery.populateFaceUpView(view, state.faceUp, contentDb);
    return view;
  }

  private _nextThreshold(ledger: ExposureLedger, rule: RuleConfig | null): number {
    if (rule === null) {
      return 0;
    }
    const threshold = rule.exposureDangerThreshold;
    if (threshold <= 0) {
      return 0;
    }
    if (ledger.total >= threshold || ledger.hasThreshold(threshold)) {
      return 0;
    }
    return threshold;
  }
}
