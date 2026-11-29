// Source: Myriad_Ruin/src/cards/content/validators/rule_effect_validator.gd

import { ContentIssue } from "../content_issue";
import { ContentRegistries } from "../content_registries";
import { ContentUtils } from "../content_utils";
import { ContentValidatorBase } from "./content_validator_base";

export class RuleEffectValidator extends ContentValidatorBase {
  validateRulesEntry(data: Record<string, unknown>, file: string): boolean {
    if (this._ctx.rulesSeen) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_SECTION,
        file,
        "kind",
        "",
        "rules",
        "Only one rules document is allowed per content pack.",
      );
      return false;
    }
    this._ctx.rulesSeen = true;
    this._readOptionalInt(data, "action_budget_per_month", 3, file, "", "", 0);
    this._readOptionalInt(data, "action_cards_drawn_per_month", 3, file, "", "", 0);
    this._readOptionalInt(data, "events_per_month", 2, file, "", "", 0);
    this._readOptionalInt(data, "world_will_grace_months", 3, file, "", "", 0);
    this._readOptionalNumber(data, "check_probability_base", 50.0, file);
    this._readOptionalNumber(data, "check_probability_slope", 10.0, file);
    this._readOptionalNumber(data, "check_probability_min", 5.0, file);
    this._readOptionalNumber(data, "check_probability_max", 95.0, file);
    this._readOptionalInt(data, "check_difficulty_cap", 6, file, "", "", 0);
    this._readRequiredInt(data, "dark_card_inserts_per_month", file, "", "", 0);
    this._readOptionalInt(data, "dark_card_min_month", 4, file, "", "", 1);
    this._readOptionalInt(data, "faction_max_pending_dark_cards", 1, file, "", "", 0);
    this._readOptionalInt(data, "action_card_hand_limit", 0, file, "", "", 0);
    this._readOptionalInt(data, "person_card_hand_limit", 2, file, "", "", 0);
    this._readOptionalInt(data, "dark_card_hand_limit", 2, file, "", "", 0);
    this._readOptionalInt(data, "dark_vault_capacity", 3, file, "", "", 0);
    this._readOptionalInt(data, "item_card_hand_limit", 0, file, "", "", 0);
    const drawStage = this._readOptionalString(data, "nantianmen_draw_start_stage", "", file, "", "");
    if (drawStage.length > 0 && !["early", "mid", "late"].includes(drawStage)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        "nantianmen_draw_start_stage",
        "",
        "nantianmen_draw_start_stage",
        "Unsupported stage for nantianmen draw gate.",
      );
    }
    this._readOptionalInt(data, "industry_establish_money_cost", 50, file, "", "", 0);
    this._readOptionalInt(data, "industry_income_money_per_month", 3, file, "", "", 0);
    this._readOptionalInt(data, "b_line_takeover_penalty_months", 2, file, "", "", 0);
    this._readOptionalInt(data, "dark_insert_exposure_fixed", 2, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_max", 100, file, "", "", 1);
    this._readOptionalInt(data, "faction_power_start", 50, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_face_up_recruit_bonus", 5, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_industry_per_month", 3, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_industry_raid_penalty", 3, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_contact_insert_bonus", 5, file, "", "", 0);
    this._readOptionalInt(data, "faction_power_dark_detonate_penalty", 10, file, "", "", 0);
    this._readOptionalInt(data, "meditation_action_cost", 3, file, "", "", 1);
    this._readOptionalInt(data, "meditation_exposure_reduction", 10, file, "", "", 1);
    this._readOptionalInt(data, "meditation_sanity_restore", 1, file, "", "", 0);
    this._readOptionalInt(data, "whitewash_money_cost", 5, file, "", "", 1);
    this._readOptionalInt(data, "whitewash_exposure_reduction", 5, file, "", "", 1);
    this._readOptionalInt(data, "attribute_slot_soft_cap", 5, file, "", "", 1);
    this._readOptionalInt(data, "interest_amount", 15, file, "", "", 1);
    this._readOptionalInt(data, "interest_period_months", 10, file, "", "", 1);
    this._readOptionalInt(data, "interest_deadline_months", 5, file, "", "", 1);
    this._readOptionalInt(data, "interest_overdue_physique_penalty", 15, file, "", "", 1);
    this._readOptionalInt(data, "dark_event_override_exposure", 30, file, "", "", 0);
    this._readOptionalInt(data, "sanity_crisis_fold_money", 3, file, "", "", 0);
    this._readOptionalInt(data, "erosion_crisis_erase_cost", 5, file, "", "", 0);
    this._readOptionalInt(data, "counterattack_reputation_penalty", 2, file, "", "", 0);
    this._readOptionalInt(data, "counterattack_sanity_penalty", 2, file, "", "", 0);
    this._readOptionalInt(data, "witness_per_month", 3, file, "", "", 1);
    this._readOptionalInt(data, "witness_hand_limit", 5, file, "", "", 1);
    this._readOptionalInt(data, "witness_market_price", 3, file, "", "", 0);
    this._readOptionalInt(data, "witness_urgent_price", 5, file, "", "", 0);
    this._readOptionalInt(data, "sanctum_defer_cost", 5, file, "", "", 0);
    this._readOptionalInt(data, "witness_sell_normalcy_interval", 3, file, "", "", 1);
    this._readOptionalInt(data, "non_attack_base_threshold", 90, file, "", "", 1);
    this._readOptionalInt(data, "non_attack_all_collapsed_threshold", 30, file, "", "", 0);
    this._readOptionalInt(data, "non_attack_dark_value", 10, file, "", "", 0);
    this._readOptionalInt(data, "non_attack_person_value", 5, file, "", "", 0);
    this._readOptionalInt(data, "non_attack_item_value", 5, file, "", "", 0);
    this._readOptionalInt(data, "non_attack_dragon_reduction", 30, file, "", "", 0);
    this._readOptionalInt(data, "trial_passed_hold_months", 8, file, "", "", 1);
    this._readOptionalInt(data, "retirement_evidence_required", 6, file, "", "", 1);
    this._readOptionalInt(data, "attribute_training_cap", 20, file, "", "", 1);
    this._readOptionalInt(data, "sanity_max", 10, file, "", "", 1);
    this._readOptionalInt(data, "sanity_start", 10, file, "", "", 0);
    this._readOptionalInt(data, "sanity_crisis_threshold", 5, file, "", "", 0);
    this._readOptionalInt(data, "sanity_dark_insert_cost", 1, file, "", "", 0);
    this._readOptionalInt(data, "sanity_late_phase_drain", 1, file, "", "", 0);
    this._readOptionalInt(data, "erosion_max", 5, file, "", "", 1);
    this._readOptionalInt(data, "erosion_crisis_limit", 2, file, "", "", 0);
    this._readOptionalNumber(data, "clue_bias_percent", 70.0, file);
    this._readOptionalInt(data, "exposure_danger_threshold", 90, file, "", "", 0);
    this._readOptionalInt(data, "pollution_collapse_threshold", 100, file, "", "", 0);
    this._readOptionalInt(data, "dark_card_top_insert_pollution_threshold", 60, file, "", "", 0);
    this._readOptionalInt(data, "dark_insert_suspicious_pollution_threshold", 30, file, "", "", 0);
    this._readOptionalInt(data, "dark_insert_critical_pollution_threshold", 60, file, "", "", 0);
    this._readOptionalNumber(data, "dark_pollution_multiplier_top", 1.5, file);
    this._readOptionalNumber(data, "dark_pollution_multiplier_middle", 1.0, file);
    this._readOptionalNumber(data, "dark_pollution_multiplier_bottom", 0.6, file);
    this._readOptionalInt(data, "person_detection_pollution_threshold", 30, file, "", "", 0);
    this._readOptionalInt(data, "exposure_monthly_decay_without_dark", 1, file, "", "", 0);
    this._readOptionalInt(data, "faction_deck_size", 10, file, "", "", 0);
    this._readOptionalInt(data, "faction_deck_draw_per_month", 2, file, "", "", 0);
    this._readOptionalInt(data, "faction_deck_reshuffle_size", 10, file, "", "", 0);
    this._readOptionalIntArray(data, "faction_upgrade_thresholds", [30, 60], file);
    this._readOptionalInt(data, "collapse_propagation_pollution", 30, file, "", "", 0);
    return true;
  }

  validateEffectEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const entryId = this._readRequiredString(data, "id", file, path, "");
    if (entryId.length === 0) return false;
    if (this._ctx.effectIds.has(entryId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        entryId,
        "id",
        `Duplicate effect id '${entryId}'.`,
      );
      return false;
    }
    let valid = true;
    const effectType = this._readRequiredString(data, "type", file, path, entryId);
    if (!ContentRegistries.EFFECT_TYPES.includes(effectType)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.type`,
        entryId,
        "type",
        `Unsupported effect type '${effectType}'.`,
      );
      valid = false;
    }
    const params = this._readRequiredDictionary(data, "params", file, path, entryId);
    const when = this._readRequiredString(data, "when", file, path, entryId);
    if (!ContentRegistries.EFFECT_WHENS.includes(when)) {
      this._report.addError(
        ContentIssue.CODE_INVALID_ENUM,
        file,
        `${path}.when`,
        entryId,
        "when",
        `Unsupported effect timing '${when}'.`,
      );
      valid = false;
    }
    if (!this._validateEffectParams(effectType, params, file, `${path}.params`, entryId)) {
      valid = false;
    }
    if (!valid) return false;

    if (effectType === "contact" || effectType === "person") {
      this._ctx.effectCardRefs.push({
        id: entryId,
        file,
        path,
        ref: String(params.card_id ?? ""),
      });
    }
    if (
      (effectType === "unlock" || effectType === "faction_pollution") &&
      "faction_id" in params &&
      String(params.faction_id ?? "").length > 0
    ) {
      this._ctx.effectFactionRefs.push({
        id: entryId,
        file,
        path,
        ref: String(params.faction_id ?? ""),
      });
    }
    this._ctx.effectIds.set(entryId, true);
    return true;
  }

  validateTriggerEntry(data: Record<string, unknown>, file: string, path: string): boolean {
    const entryId = this._readRequiredString(data, "id", file, path, "");
    if (entryId.length === 0) return false;
    if (this._ctx.triggerIds.has(entryId)) {
      this._report.addError(
        ContentIssue.CODE_DUPLICATE_ID,
        file,
        `${path}.id`,
        entryId,
        "id",
        `Duplicate trigger id '${entryId}'.`,
      );
      return false;
    }
    this._ctx.triggerIds.set(entryId, true);
    return true;
  }

  private _validateEffectParams(
    effectType: string,
    params: Record<string, unknown>,
    file: string,
    path: string,
    entityId: string,
  ): boolean {
    let valid = true;
    switch (effectType) {
      case "money": {
        const op = String(params.op ?? "");
        if (op === "add") {
          valid = this._effectInteger(params, "amount");
        } else if (op === "multiply") {
          valid = this._effectNumber(params, "factor");
        } else {
          valid = false;
        }
        break;
      }
      case "attribute":
        valid =
          ContentRegistries.attributeIds().includes(String(params.attribute ?? "")) &&
          this._effectInteger(params, "amount");
        break;
      case "clue":
        if (String(params.op ?? "add") === "false_info") {
          valid = true;
        } else {
          valid = this._effectInteger(params, "amount", false);
        }
        break;
      case "contact":
      case "person":
        valid = typeof params.card_id === "string" && params.card_id.length > 0;
        if (effectType === "contact") {
          const globalLimit = params.global_limit ?? 3;
          valid = valid && ContentUtils.isInteger(globalLimit) && Math.trunc(Number(globalLimit)) > 0;
        }
        break;
      case "dark_card":
        valid = true;
        break;
      case "exposure":
        valid = this._effectInteger(params, "amount");
        break;
      case "sanity":
      case "erosion":
        valid = this._effectInteger(params, "amount", false);
        break;
      case "unlock":
        valid = typeof params.faction_id === "string" && params.faction_id.length > 0;
        break;
      case "faction_stance":
        valid = true;
        break;
      case "faction_pollution": {
        const factionId = String(params.faction_id ?? "");
        valid =
          typeof params.faction_id === "string" &&
          (factionId.length === 0 || ContentRegistries.FACTION_IDS.includes(factionId)) &&
          this._effectInteger(params, "amount");
        break;
      }
      case "faction_power": {
        const powerFactionId = String(params.faction_id ?? "");
        valid =
          typeof params.faction_id === "string" &&
          (powerFactionId.length === 0 || ContentRegistries.FACTION_IDS.includes(powerFactionId)) &&
          this._effectInteger(params, "amount");
        break;
      }
      case "hand_card_remove": {
        const cardTypeName = String(params.card_type ?? "any");
        const count = params.count ?? 1;
        valid =
          ["any", "action", "contact", "person", "dark"].includes(cardTypeName) &&
          ContentUtils.isInteger(count) &&
          Math.trunc(Number(count)) >= 1;
        break;
      }
    }
    if (!valid) {
      this._report.addError(
        ContentIssue.CODE_INVALID_VALUE,
        file,
        path,
        entityId,
        "params",
        `Invalid params for effect type '${effectType}'.`,
      );
    }
    return valid;
  }

  private _effectInteger(params: Record<string, unknown>, key: string, required = true): boolean {
    if (!(key in params)) return !required;
    return ContentUtils.isInteger(params[key]);
  }

  private _effectNumber(params: Record<string, unknown>, key: string): boolean {
    if (!(key in params)) return false;
    const v = params[key];
    return typeof v === "number" && Number.isFinite(v);
  }
}
