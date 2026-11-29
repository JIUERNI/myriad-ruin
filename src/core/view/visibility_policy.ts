// Source: Myriad_Ruin/src/cards/view/visibility_policy.gd

import { deepClone, isPlainObject, toInt } from "../gdcompat";
import { VisibilityRules } from "../rules/visibility/visibility_rules";
import type { RunState } from "../state/run_state";

export class VisibilityPolicy {
  static isFactionPublicState(state: RunState | null, factionId: string): boolean {
    return VisibilityRules.isFactionPublicState(state, factionId);
  }

  static publicEvent(event: Record<string, unknown>, state: RunState | null): Record<string, unknown> {
    const kind = String(event.kind ?? "");
    const fieldMap: Record<string, string[]> = {
      run_started: ["month", "hand_size", "target_count"],
      lineage_documented_placeholder: ["lineage_id", "status"],
      action_cards_drawn: ["month", "count"],
      month_faction_batches_completed: [
        "month",
        "faction_ids",
        "public_reveal_count",
        "dark_detonations_processed",
      ],
      month_event_response_started: ["month", "event_ids"],
      month_event_responded: ["month", "event_id", "response_id"],
      face_up_intervention_locked: ["month", "faction_id", "intervention_id", "action_slot_cost"],
      faction_face_up_resolved: [
        "month",
        "faction_id",
        "card_id",
        "intervention_id",
        "intervention_locked",
        "collapsed",
        "next_month_preview",
      ],
      faction_collapse_spread: [
        "source_faction_id",
        "faction_id",
        "amount",
        "pollution",
        "collapsed",
      ],
      faction_collapse_propagated: ["faction_id", "target_faction_ids"],
      month_report_ready: ["month", "collapsed_faction_ids", "dark_detonations", "terminal"],
      run_ended: ["outcome_name", "summary"],
      month_end_hooks_pending: ["month", "hooks"],
      month_ended: ["month"],
      placement_committed: [
        "target_id",
        "target_kind",
        "action_card_cost",
        "action_slot_cost",
        "revision",
        "instance_id",
        "definition_id",
      ],
      card_returned_to_hand: ["instance_id", "month", "revision"],
      card_relocated: ["instance_id", "from_target_id", "target_id", "revision"],
      hand_card_added: ["instance_id", "reason"],
      hand_card_removed: ["instance_id", "reason"],
      hand_card_discarded: ["instance_id", "reason"],
      hand_sorted: ["mode"],
      hand_card_moved: ["instance_id", "from_index", "to_index"],
      faction_card_played: [
        "faction_id",
        "card_id",
        "month",
        "revision",
        "queue_count",
        "played_count",
      ],
      dark_card_inserted: ["faction_id", "position", "month", "revision"],
      faction_deck_inserted: ["faction_id", "position", "month", "revision"],
      exposure_applied: [
        "amount",
        "total",
        "month_delta",
        "source_id",
        "timing",
        "faction_id",
      ],
      exposure_threshold_reached: ["threshold", "total", "month", "source_id"],
      faction_pollution_changed: ["faction_id", "amount", "pollution", "month", "revision"],
      dark_card_detonated: [
        "faction_id",
        "month",
        "card_revealed",
        "pollution_applied",
        "discovered",
      ],
      faction_audit_triggered: [
        "faction_id",
        "audit_kind",
        "exposure",
        "exposure_total",
        "month",
      ],
      faction_relation_changed: [
        "faction_a",
        "faction_b",
        "delta",
        "before",
        "after",
        "month",
      ],
    };

    const allowedFields = fieldMap[kind];
    if (!allowedFields) {
      return {};
    }
    if (
      "faction_id" in event &&
      !VisibilityPolicy.isFactionPublicState(state, String(event.faction_id ?? ""))
    ) {
      return {};
    }
    if (
      (kind === "faction_face_up_resolved" || kind === "face_up_intervention_locked") &&
      !VisibilityPolicy.isFactionPublicState(state, String(event.faction_id ?? ""))
    ) {
      return {};
    }
    if (kind === "world_will_descend" || kind === "world_will_cleared") {
      return deepClone(event);
    }
    if (
      kind === "faction_collapse_propagated" &&
      !VisibilityPolicy.isFactionPublicState(state, String(event.faction_id ?? ""))
    ) {
      return {};
    }
    if (
      kind === "faction_collapse_spread" &&
      (!VisibilityPolicy.isFactionPublicState(state, String(event.source_faction_id ?? "")) ||
        !VisibilityPolicy.isFactionPublicState(state, String(event.faction_id ?? "")))
    ) {
      return {};
    }

    const projected: Record<string, unknown> = {
      seq: toInt(event.seq, 0),
      kind,
    };
    for (const field of allowedFields) {
      if (!(field in event)) {
        continue;
      }
      const value = event[field];
      if (kind === "month_report_ready" && field === "collapsed_faction_ids" && Array.isArray(value)) {
        const visibleIds: string[] = [];
        for (const factionId of value) {
          if (VisibilityPolicy.isFactionPublicState(state, String(factionId))) {
            visibleIds.push(String(factionId));
          }
        }
        projected[field] = visibleIds;
        continue;
      }
      if (
        kind === "faction_collapse_propagated" &&
        field === "target_faction_ids" &&
        Array.isArray(value)
      ) {
        const visibleTargets: string[] = [];
        for (const factionId of value) {
          if (VisibilityPolicy.isFactionPublicState(state, String(factionId))) {
            visibleTargets.push(String(factionId));
          }
        }
        projected[field] = visibleTargets;
        continue;
      }
      if (field === "card_revealed" && isPlainObject(value)) {
        projected[field] = {
          display_name: String(value.display_name ?? ""),
          display_text: String(value.display_text ?? ""),
          art_key: String(value.art_key ?? ""),
          effect_text: String(value.effect_text ?? ""),
        };
      } else {
        projected[field] = Array.isArray(value) || isPlainObject(value) ? deepClone(value) : value;
      }
    }
    return projected;
  }

  static publishable(event: Record<string, unknown>, state: RunState | null): Record<string, unknown> {
    return VisibilityPolicy.publicEvent(event, state);
  }
}
