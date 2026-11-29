// Source: Myriad_Ruin/src/cards/rules/resolution/check_executor.gd

import type { RunState } from "../../state/run_state";
import { RuleConfig } from "../../content/rule_config";
import { clampf, deepClone, isPlainObject, maxi, mini, toFloat, toInt } from "../../gdcompat";
import type { RngStream } from "../../rng/rng_stream";

export class CheckExecutor {
  static readonly OUTCAST_PHYSIQUE_BONUS = 2;

  private _ruleConfig: RuleConfig;

  constructor(ruleConfig: RuleConfig | null = null) {
    this._ruleConfig = ruleConfig ?? new RuleConfig();
  }

  resolve(
    spec: Record<string, unknown>,
    context: Record<string, unknown>,
    rng: RngStream | null,
  ): Record<string, unknown> {
    // 借命（2026-11-29）：挂起的判定直接通过，用掉就清标记
    const runState = (context.run_state as RunState | undefined) ?? null;
    if (runState !== null && runState.flags["spell_borrow_life_pending"] === true) {
      runState.flags["spell_borrow_life_pending"] = false;
      return { valid: true, kind: "borrow_life", passed: true, reason: "spell_borrow_life", consumed: false };
    }
    const prepared = this.preview(spec, context);
    if (!(prepared.valid ?? false) || String(prepared.kind ?? "") === "none") {
      return prepared;
    }
    const kind = String(prepared.kind ?? "");
    if (kind === "threshold") {
      const thresholdPassed =
        toInt(prepared.attribute_value, 0) >= toInt(prepared.difficulty, 0);
      prepared.passed = thresholdPassed;
      prepared.reason = thresholdPassed ? "passed" : "failed";
      return prepared;
    }
    if (rng === null) {
      return { valid: false, reason: "rng_unavailable" };
    }
    const chance = toFloat(prepared.chance_percent, 0.0);
    const roll = rng.randf() * 100.0;
    const success = roll < chance;
    prepared.passed = success;
    prepared.roll_percent = roll;
    prepared.reason = success ? "passed" : "failed";
    return prepared;
  }

  preview(spec: Record<string, unknown>, context: Record<string, unknown>): Record<string, unknown> {
    if (Object.keys(spec).length === 0 || String(spec.random ?? "") === "none") {
      return {
        valid: true,
        kind: "none",
        passed: true,
        reason: "no_check",
        modifiers: [],
      };
    }
    let kind = String(spec.type ?? "");
    if (kind !== "threshold" && kind !== "probability") {
      return { valid: false, reason: "invalid_check_type" };
    }
    const attribute = String(spec.attribute ?? "");
    const attributes = isPlainObject(context.attributes) ? context.attributes : {};
    let value = 0;
    if ("chance_percent" in spec) {
      kind = "probability";
    } else if (!(attribute in attributes)) {
      return { valid: false, reason: "unsupported_attribute", attribute };
    } else {
      value = toInt(attributes[attribute], 0);
    }

    const globalCheckDelta = toInt(context.global_check_delta, 0);
    if (globalCheckDelta !== 0) {
      value = maxi(0, value + globalCheckDelta);
    }

    let lineageBonus = 0;
    const lineageId = String(context.lineage_id ?? "");
    if (lineageId === "lineage.outcast" && attribute === "physique") {
      lineageBonus = CheckExecutor.OUTCAST_PHYSIQUE_BONUS;
      value += lineageBonus;
    }

    const modifiers = this._aggregateModifiers(context.modifiers);
    let difficulty = toInt(spec.difficulty, 0);
    let difficultyDelta = 0;
    for (const modifier of modifiers) {
      if (String(modifier.kind ?? "difficulty_delta") === "difficulty_delta") {
        difficultyDelta += toInt(modifier.value, 0);
      }
    }
    const person = isPlainObject(context.person_adjustments) ? context.person_adjustments : {};
    const personDelta =
      toInt(person.origin_mismatch, 0) * 2 +
      toInt(person.craft_below, 0) +
      toInt(person.suspicious_background, 0);
    difficulty = maxi(difficulty + difficultyDelta + personDelta, 0);
    const rawDifficulty = difficulty;
    difficulty = mini(difficulty, this._ruleConfig.checkDifficultyCap);

    const result: Record<string, unknown> = {
      valid: true,
      kind,
      attribute,
      attribute_value: value,
      global_check_delta: globalCheckDelta,
      lineage_bonus: lineageBonus,
      difficulty,
      uncapped_difficulty: rawDifficulty,
      chance_percent: null,
      roll_percent: null,
      modifiers,
    };
    if (kind === "threshold") {
      const passed = value >= difficulty;
      result.passed = passed;
      result.reason = passed ? "passed" : "failed";
      return result;
    }
    let chance =
      "chance_percent" in spec
        ? toFloat(spec.chance_percent, 0.0)
        : this._ruleConfig.checkProbabilityBase +
          (value - difficulty) * this._ruleConfig.checkProbabilitySlope;
    if (!("chance_percent" in spec)) {
      chance = clampf(
        chance,
        this._ruleConfig.checkProbabilityMin,
        this._ruleConfig.checkProbabilityMax,
      );
    } else {
      chance = clampf(chance, 0.0, 100.0);
    }
    result.chance_percent = chance;
    result.passed = null;
    result.reason = "pending_roll";
    return result;
  }

  resolveRequirement(
    requirement: Record<string, unknown>,
    context: Record<string, unknown>,
  ): Record<string, unknown> {
    const resource = String(requirement.resource ?? "");
    const minimum = toInt(requirement.min, 0);
    const current = toInt(context[resource], 0);
    const passed = current >= minimum;
    return {
      valid: true,
      kind: "requirement",
      passed,
      resource,
      resource_value: current,
      difficulty: minimum,
      reason: passed ? "passed" : "failed",
    };
  }

  private _aggregateModifiers(rawModifiers: unknown): Record<string, unknown>[] {
    const best: Record<string, Record<string, unknown>> = {};
    if (!Array.isArray(rawModifiers)) return [];
    for (const raw of rawModifiers) {
      if (!isPlainObject(raw)) continue;
      const group = String(raw.stack_group ?? raw.source_id ?? "default");
      if (!(group in best)) {
        best[group] = deepClone(raw);
        continue;
      }
      const previous = best[group]!;
      const candidateValue = toInt(raw.value, 0);
      const previousValue = toInt(previous.value, 0);
      const kind = String(raw.kind ?? "difficulty_delta");
      if (
        (kind === "difficulty_delta" && candidateValue < previousValue) ||
        (kind !== "difficulty_delta" && candidateValue > previousValue)
      ) {
        best[group] = deepClone(raw);
      }
    }
    return Object.values(best);
  }
}
