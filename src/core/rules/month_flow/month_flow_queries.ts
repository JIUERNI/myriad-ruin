// Source: Myriad_Ruin/src/cards/rules/month_flow/month_flow_queries.gd

import { ContentUtils } from "../../content/content_utils";
import { asArray, asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { FlowState } from "../../state/flow_state";
import { RunState } from "../../state/run_state";
import { MonthFlowSupport } from "./month_flow_support";
import { MonthlyObjectiveService } from "./monthly_objective_service";

export class MonthFlowQueries extends MonthFlowSupport {
  override getStatus(): Record<string, unknown> {
    if (!this._isReady() || this._runState === null) {
      return { active: false };
    }
    const state = this._getFlowState();
    return {
      active: Object.keys(state).length > 0,
      month: this._runState.month,
      phase: this._runState.phase,
      begun_month: toInt(state.begun_month, -1),
      factions_completed: [...asArray(state.factions_completed)],
      batches_complete: Boolean(state.batches_complete),
      event_pending: this._hasPendingMonthEvent(),
      resolution_history_count: this._runState.resolutionHistory.length,
      content_readiness: this.getContentReadiness(),
      pending_hooks: [],
    };
  }

  override getMonthSummary(): Record<string, unknown> {
    if (!this._isReady() || this._runState === null) {
      return { active: false };
    }
    const flowState = this._getFlowState();
    const completedFactions: string[] = [];
    for (const factionId of asArray(flowState.factions_completed)) {
      completedFactions.push(String(factionId));
    }
    const publicReveals: Record<string, unknown>[] = [];
    for (const rawReveal of asArray(flowState.public_reveals)) {
      if (!isPlainObject(rawReveal)) {
        continue;
      }
      publicReveals.push({
        faction_id: String(rawReveal.faction_id ?? ""),
        card_id: String(rawReveal.card_id ?? ""),
      });
    }
    const publicInterventions: Record<string, unknown>[] = [];
    for (const rawPending of asArray(flowState.pending_face_ups)) {
      if (!isPlainObject(rawPending)) {
        continue;
      }
      const factionId = String(rawPending.faction_id ?? "");
      if (!this._isFactionPublic(factionId)) {
        continue;
      }
      publicInterventions.push({
        faction_id: factionId,
        card_id: String(rawPending.card_id ?? ""),
        pending: !rawPending.resolved,
        intervention_locked: Boolean(rawPending.intervention_locked),
      });
    }
    const darkDetonations = this._currentMonthDarkDetonations();
    let report: Record<string, unknown> = {};
    const rawReport = this._runState.flags[FlowState.KEY_MONTH_REPORT];
    if (isPlainObject(rawReport)) {
      report = deepClone(rawReport);
      const publicCollapsed: string[] = [];
      for (const factionId of asArray(report.collapsed_faction_ids)) {
        if (this._isFactionPublic(String(factionId))) {
          publicCollapsed.push(String(factionId));
        }
      }
      report.collapsed_faction_ids = publicCollapsed;
    }
    report.ending = String(this._runState.flags[FlowState.KEY_ENDING] ?? "");
    const worldWill = asDict(this._runState.flags[FlowState.KEY_WORLD_WILL]);
    if (Object.keys(worldWill).length === 0) {
      report.world_will = { active: false, deadline_month: 0 };
    } else {
      report.world_will = {
        active: true,
        deadline_month: toInt(worldWill.deadline_month, 0),
      };
    }
    const showSummary =
      this._runState.phase === RunState.PHASE_MONTH_REPORT ||
      this._runState.phase === RunState.PHASE_MONTH_EVENT_RESPONSE ||
      this._runState.isRunEnded();
    return {
      active: true,
      month_flow_active: Object.keys(flowState).length > 0,
      month: this._runState.month,
      phase: this._runState.phase,
      action_budget: this._runState.actionBudget,
      money: this._runState.money,
      hand_count: this._runState.hand.length,
      resolution_count: this._runState.resolutionHistory.length,
      factions_completed: completedFactions,
      public_reveals: publicReveals,
      face_up_interventions: publicInterventions,
      event_pending: this._hasPendingMonthEvent(),
      pending_events: this._visiblePendingEvents(),
      dark_detonations: darkDetonations,
      report,
      summary: showSummary ? this._buildMonthSummary() : {},
      ending: String(this._runState.flags[FlowState.KEY_ENDING] ?? ""),
      content_readiness: this.getContentReadiness(),
    };
  }

  override getContentReadiness(): Record<string, unknown> {
    const legacyFactions: string[] = [];
    const blockers: string[] = [];
    if (this._contentDb !== null) {
      for (const definition of this._contentDb.getFactionDeckDefinitions()) {
        if (definition.schemaVersion !== 2) {
          legacyFactions.push(definition.factionId);
        }
      }
    }
    if (legacyFactions.length > 0) {
      blockers.push("R2a_V2_ROLE_CONTENT_PENDING");
    }
    const r3DarkContentAvailable = this._hasDocumentedDarkContent();
    if (!r3DarkContentAvailable) {
      blockers.push("R3_DOCUMENTED_DARK_CONTENT_PENDING");
    }
    const unsupportedR3Handlers = this._unsupportedR3HandlerIds();
    if (unsupportedR3Handlers.length > 0) {
      blockers.push("R3_DARK_EFFECT_HANDLERS_PENDING");
    }
    return {
      mode: legacyFactions.length > 0 ? "legacy_compatibility" : "v2",
      v2_playable: blockers.length === 0,
      legacy_factions: legacyFactions,
      r3_documented_dark_content_available: r3DarkContentAvailable,
      r3_unsupported_dark_handlers: unsupportedR3Handlers,
      blockers,
    };
  }

  private _buildMonthSummary(): Record<string, unknown> {
    if (this._runState === null) return {};
    const month = this._runState.month;
    const resolutions: Record<string, unknown>[] = [];
    const clues: Record<string, unknown>[] = [];
    const seenClues: Record<string, boolean> = {};
    for (const rawEntry of this._runState.resolutionHistory) {
      if (!isPlainObject(rawEntry)) {
        continue;
      }
      if (toInt(rawEntry.month, -1) !== month) {
        continue;
      }
      const details = asDict(rawEntry.details);
      const targetId = String(details.target_id ?? "");
      const target = this._contentDb !== null ? this._contentDb.getTarget(targetId) : null;
      resolutions.push({
        target_id: targetId,
        target_label_key: target !== null ? target.labelKey : "",
        target_kind: target !== null ? ContentUtils.targetKindToString(target.kind) : "",
        owner_id: target !== null ? target.ownerId : "",
        faction_id: String(details.faction_id ?? ""),
        outcome: String(rawEntry.outcome ?? ""),
        effect_texts: [...asArray(rawEntry.effect_texts)],
        check: this._resolutionCheckSummary(rawEntry),
      });
      for (const rawEffect of asArray(rawEntry.effects)) {
        if (!isPlainObject(rawEffect)) {
          continue;
        }
        if (!rawEffect.applied || String(rawEffect.type ?? "") !== "clue") {
          continue;
        }
        const clue = asDict(rawEffect.clue);
        if (!clue.ok) {
          continue;
        }
        const key = `${String(clue.node_id ?? "")}|${String(clue.faction_id ?? "")}|${toInt(clue.available_month, 0)}`;
        if (key in seenClues) {
          continue;
        }
        seenClues[key] = true;
        const flaw = asDict(clue.flaw);
        clues.push({
          node_id: String(clue.node_id ?? ""),
          faction_id: String(clue.faction_id ?? ""),
          available_month: toInt(clue.available_month, 0),
          flaw_text: String(flaw.flaw_text ?? ""),
          flaw_count: toInt(flaw.count, 0),
          flaw_total: toInt(flaw.total, 0),
        });
      }
    }

    const factionMoves: Record<string, unknown>[] = [];
    const darkEvents: Record<string, unknown>[] = [];
    const eventResponses: Record<string, unknown>[] = [];
    for (const rawEvent of this._runState.eventLog.getEvents()) {
      if (!isPlainObject(rawEvent)) {
        continue;
      }
      if (toInt(rawEvent.month, -1) !== month) {
        continue;
      }
      switch (String(rawEvent.kind ?? "")) {
        case "faction_face_up_resolved": {
          const factionId = String(rawEvent.faction_id ?? "");
          if (!this._isFactionPublic(factionId)) {
            break;
          }
          const preview = asDict(rawEvent.next_month_preview);
          factionMoves.push({
            faction_id: factionId,
            card_name: this._cardDisplayName(String(rawEvent.card_id ?? "")),
            forecast: String(preview.forecast ?? ""),
            collapsed: Boolean(rawEvent.collapsed),
          });
          break;
        }
        case "dark_card_detonated": {
          const factionId = String(rawEvent.faction_id ?? "");
          if (!this._isFactionPublic(factionId)) {
            break;
          }
          const revealed = asDict(rawEvent.card_revealed);
          darkEvents.push({
            faction_id: factionId,
            card_name: String(revealed.display_name ?? ""),
            pollution: toInt(rawEvent.pollution_applied, 0),
            discovered: Boolean(rawEvent.discovered),
          });
          break;
        }
        case "month_event_responded": {
          const eventId = String(rawEvent.event_id ?? "");
          const definition =
            this._contentDb !== null ? this._contentDb.getEvent(eventId) : {};
          eventResponses.push({
            event_id: eventId,
            event_name: String(definition.display_name ?? eventId),
            response_id: String(rawEvent.response_id ?? ""),
            outcome: String(rawEvent.outcome ?? ""),
          });
          break;
        }
      }
    }

    return {
      month,
      resolutions,
      clues,
      faction_moves: factionMoves,
      dark_events: darkEvents,
      event_responses: eventResponses,
      deltas: this._monthDeltas(),
      objective: MonthlyObjectiveService.evaluate(this._runState),
    };
  }

  private _resolutionCheckSummary(entry: Record<string, unknown>): Record<string, unknown> {
    const checks = asArray(entry.checks);
    if (checks.length === 0 || !isPlainObject(checks[0])) {
      return { kind: "none" };
    }
    const check = checks[0];
    return {
      kind: String(check.kind ?? "none"),
      attribute: String(check.attribute ?? ""),
      value: toInt(check.attribute_value, 0),
      difficulty: toInt(check.difficulty, 0),
      passed: Boolean(check.passed ?? true),
    };
  }

  private _monthDeltas(): Record<string, unknown> {
    if (this._runState === null) return {};
    const snapshot = asDict(this._runState.flags[FlowState.KEY_MONTH_START_SNAPSHOT]);
    if (Object.keys(snapshot).length === 0 || toInt(snapshot.month, -1) !== this._runState.month) {
      return {};
    }
    const attributesBefore = asDict(snapshot.attributes);
    const attributesAfter = deepClone(this._runState.attributes);
    const attributeDeltas: Record<string, unknown> = {};
    for (const [key, rawAfter] of Object.entries(attributesAfter)) {
      const after = toInt(rawAfter, 0);
      const before = toInt(attributesBefore[key], after);
      if (before !== after) {
        attributeDeltas[key] = { before, after };
      }
    }
    return {
      money: {
        before: toInt(snapshot.money, 0),
        after: this._runState.money,
      },
      exposure: {
        before: toInt(snapshot.exposure, 0),
        after: this._runState.exposure.total,
      },
      sanity: {
        before: toInt(snapshot.sanity, 0),
        after: this._runState.player.sanity(),
      },
      attributes: attributeDeltas,
    };
  }

  private _cardDisplayName(cardId: string): string {
    if (this._contentDb === null) {
      return cardId;
    }
    const definition = this._contentDb.getCard(cardId);
    if (definition === null) {
      return cardId;
    }
    let key = String(definition.metadata.display_name ?? "");
    if (key.length === 0) {
      key = definition.titleKey;
    }
    if (key.length === 0) {
      return cardId;
    }
    return key;
  }
}
