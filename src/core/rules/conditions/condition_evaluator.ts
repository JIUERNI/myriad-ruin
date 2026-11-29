// Source: Myriad_Ruin/src/cards/rules/conditions/condition_evaluator.gd

import { asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import type { RunState } from "../../state/run_state";

export interface ConditionResult {
  ok: boolean;
  reason: string;
  details: Record<string, unknown>;
}

export class ConditionEvaluator {
  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  matches(condition: Record<string, unknown>): ConditionResult {
    if (this._state === null) {
      return this._failure("run_not_started", {});
    }
    if (Object.keys(condition).length === 0) {
      return this._success();
    }

    let result = this._checkMinMonth(condition);
    if (!result.ok) return result;
    result = this._checkMaxMonth(condition);
    if (!result.ok) return result;
    result = this._checkLineage(condition);
    if (!result.ok) return result;
    result = this._checkPollution(condition);
    if (!result.ok) return result;
    result = this._checkExposure(condition);
    if (!result.ok) return result;
    result = this._checkAttributes(condition);
    if (!result.ok) return result;
    result = this._checkCounters(condition);
    if (!result.ok) return result;
    result = this._checkFlags(condition);
    if (!result.ok) return result;
    return this._success();
  }

  private _checkMinMonth(condition: Record<string, unknown>): ConditionResult {
    if (!("min_month" in condition)) return this._success();
    const minimum = toInt(condition.min_month, 0);
    if (this._state!.month < minimum) {
      return this._failure("min_month", { required: minimum, actual: this._state!.month });
    }
    return this._success();
  }

  private _checkMaxMonth(condition: Record<string, unknown>): ConditionResult {
    if (!("max_month" in condition)) return this._success();
    const maximum = toInt(condition.max_month, 0);
    if (maximum > 0 && this._state!.month > maximum) {
      return this._failure("max_month", { required: maximum, actual: this._state!.month });
    }
    return this._success();
  }

  private _checkLineage(condition: Record<string, unknown>): ConditionResult {
    if ("lineage_id" in condition) {
      const expected = String(condition.lineage_id ?? "");
      if (expected !== this._state!.lineageId) {
        return this._failure("lineage_id", {
          required: expected,
          actual: this._state!.lineageId,
        });
      }
    }
    if ("lineage_ids" in condition) {
      const allowed = Array.isArray(condition.lineage_ids) ? condition.lineage_ids : [];
      if (!allowed.includes(this._state!.lineageId)) {
        return this._failure("lineage_ids", {
          required: deepClone(allowed),
          actual: this._state!.lineageId,
        });
      }
    }
    return this._success();
  }

  private _checkPollution(condition: Record<string, unknown>): ConditionResult {
    const minimums = this._asDictionary(condition.min_pollution);
    for (const [factionId, reqVal] of Object.entries(minimums)) {
      const deck = this._state!.getFactionDeck(factionId);
      const required = toInt(reqVal, 0);
      if (deck === null || deck.collapsed) {
        return this._failure("min_pollution", { faction_id: factionId, required, actual: 0 });
      }
      if (deck.pollution < required) {
        return this._failure("min_pollution", {
          faction_id: factionId,
          required,
          actual: deck.pollution,
        });
      }
    }

    const maximums = this._asDictionary(condition.max_pollution);
    for (const [factionId, reqVal] of Object.entries(maximums)) {
      const deck = this._state!.getFactionDeck(factionId);
      const required = toInt(reqVal, 0);
      if (deck === null) {
        return this._failure("max_pollution", { faction_id: factionId, required, actual: 0 });
      }
      if (deck.pollution > required) {
        return this._failure("max_pollution", {
          faction_id: factionId,
          required,
          actual: deck.pollution,
        });
      }
    }

    if ("min_takeover_pressure" in condition) {
      const requiredPressure = toInt(condition.min_takeover_pressure, 0);
      const actualPressure = this._state!.endgame
        ? this._state!.endgame.takeoverPressure()
        : 0;
      if (actualPressure < requiredPressure) {
        return this._failure("min_takeover_pressure", {
          required: requiredPressure,
          actual: actualPressure,
        });
      }
    }

    if ("min_suppress" in condition) {
      const minimums = this._asDictionary(condition.min_suppress);
      for (const [factionId, required] of Object.entries(minimums)) {
        const actual = toInt(this._state!.suppressCounts[factionId], 0);
        if (actual < toInt(required, 0)) {
          return this._failure("min_suppress", { faction_id: factionId, required, actual });
        }
      }
    }
    if ("industry_active" in condition && Array.isArray(condition.industry_active)) {
      for (const rawFactionId of condition.industry_active) {
        const factionId = String(rawFactionId);
        if (!this._state!.industry || !this._state!.industry.isActive(factionId)) {
          return this._failure("industry_active", { faction_id: factionId });
        }
      }
    }

    if ("industry_inactive" in condition && Array.isArray(condition.industry_inactive)) {
      for (const rawFactionId of condition.industry_inactive) {
        const factionId = String(rawFactionId);
        if (this._state!.industry && this._state!.industry.isActive(factionId)) {
          return this._failure("industry_inactive", { faction_id: factionId });
        }
      }
    }

    if ("all_factions_below" in condition) {
      const threshold = toInt(condition.all_factions_below, 0);
      for (const [factionId, deck] of Object.entries(this._state!.factionDecks)) {
        if (deck && deck.pollution >= threshold) {
          return this._failure("all_factions_below", {
            faction_id: factionId,
            required_below: threshold,
            actual: deck.pollution,
          });
        }
      }
    }

    if ("any_faction_above" in condition) {
      const threshold = toInt(condition.any_faction_above, 0);
      let matched = false;
      for (const deck of Object.values(this._state!.factionDecks)) {
        if (deck && deck.pollution >= threshold) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        return this._failure("any_faction_above", { required: threshold });
      }
    }

    return this._success();
  }

  private _checkExposure(condition: Record<string, unknown>): ConditionResult {
    if ("min_exposure" in condition) {
      const minimum = toInt(condition.min_exposure, 0);
      const actual = this._state!.exposure ? this._state!.exposure.total : 0;
      if (actual < minimum) {
        return this._failure("min_exposure", { required: minimum, actual });
      }
    }
    if ("max_exposure" in condition) {
      const maximum = toInt(condition.max_exposure, 0);
      const actual = this._state!.exposure ? this._state!.exposure.total : 0;
      if (actual > maximum) {
        return this._failure("max_exposure", { required: maximum, actual });
      }
    }
    return this._success();
  }

  private _checkAttributes(condition: Record<string, unknown>): ConditionResult {
    const minimums = this._asDictionary(condition.min_attribute);
    for (const [attribute, reqVal] of Object.entries(minimums)) {
      const required = toInt(reqVal, 0);
      const actual = this._state!.player ? this._state!.player.attribute(attribute) : 0;
      if (actual < required) {
        return this._failure("min_attribute", { attribute, required, actual });
      }
    }
    return this._success();
  }

  private _checkCounters(condition: Record<string, unknown>): ConditionResult {
    const checks: Record<string, number> = {
      min_clues: this._state!.clueTotalEarned, // 甲：看累计获得，不看当前持有
      min_evidence: this._state!.endgame ? this._state!.endgame.evidenceIds().length : 0,
      min_persons: this._state!.persons.aliveCount(),
      min_items: this._state!.items.count(),
      min_witness_sold: this._state!.economy
        ? toInt(this._state!.economy.sanctumView().sold_total, 0)
        : 0,
      min_dark_inserts: this._state!.darkInsertsTotal,
      min_months_without_dark: this._state!.monthsWithoutDark,
    };
    for (const [field, actual] of Object.entries(checks)) {
      if (!(field in condition)) continue;
      const required = toInt(condition[field], 0);
      if (actual < required) {
        return this._failure(field, { required, actual });
      }
    }
    const perFaction = this._asDictionary(condition.min_dark_inserts_by_faction);
    for (const [factionId, reqVal] of Object.entries(perFaction)) {
      const required = toInt(reqVal, 0);
      const actual = toInt(this._state!.darkInsertsByFaction[factionId], 0);
      if (actual < required) {
        return this._failure("min_dark_inserts_by_faction", {
          faction_id: factionId,
          required,
          actual,
        });
      }
    }
    return this._success();
  }

  private _checkFlags(condition: Record<string, unknown>): ConditionResult {
    const expectedFlags = this._asDictionary(condition.flags);
    for (const [key, expected] of Object.entries(expectedFlags)) {
      const actual = key in this._state!.flags ? this._state!.flags[key] : null;
      if (actual !== expected) {
        return this._failure("flags", { key, required: expected, actual });
      }
    }
    return this._success();
  }

  private _asDictionary(value: unknown): Record<string, unknown> {
    return isPlainObject(value) ? deepClone(asDict(value)) : {};
  }

  private _success(): ConditionResult {
    return { ok: true, reason: "", details: {} };
  }

  private _failure(reason: string, details: Record<string, unknown> = {}): ConditionResult {
    return { ok: false, reason, details: deepClone(details) };
  }
}
