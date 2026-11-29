// Source: Myriad_Ruin/src/cards/rules/person/person_quest_service.gd

import { asDict, deepClone, toInt } from "../../gdcompat";
import { AttributeSet } from "../../state/attribute_set";
import { PersonState } from "../../state/person_state";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";

export class PersonQuestService {
  static readonly MAX_STAGE = 3;
  static readonly VALID_PATH_INDEXES: readonly number[] = [0, 1, 2];

  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  canAdvance(personId: string, pathIndex = -1): Record<string, unknown> {
    if (this._state === null || !this._state.persons) {
      return { ok: false, reason: "run_not_started" };
    }
    const entry = this._state.persons.entry(personId);
    if (Object.keys(entry).length === 0 || entry.alive !== true) {
      return { ok: false, reason: "person_unavailable" };
    }
    if (String(entry.faction_id ?? "").length === 0) {
      return { ok: false, reason: "person_not_assigned" };
    }
    const resolvedPath = this._resolvePath(entry, pathIndex);
    const stage = this._state.persons.stageOf(personId, resolvedPath);
    if (stage >= PersonQuestService.MAX_STAGE) {
      return { ok: false, reason: "quest_completed", path_index: resolvedPath };
    }
    return { ok: true, reason: "", stage, path_index: resolvedPath };
  }

  private _resolvePath(entry: Record<string, unknown>, pathIndex: number): number {
    if (PersonQuestService.VALID_PATH_INDEXES.includes(pathIndex)) return pathIndex;
    const selected = toInt(entry.selected_path, -1);
    return selected >= 0 ? selected : 0;
  }

  advance(personId: string, pathIndex = -1): StateResult {
    const verdict = this.canAdvance(personId, pathIndex);
    if (verdict.ok !== true || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, verdict);
    }
    const entryBefore = this._state.persons.entry(personId);
    const resolvedPath = toInt(verdict.path_index, this._resolvePath(entryBefore, pathIndex));
    const branchProbe = this._state.persons.findPathBranchEntry(personId, resolvedPath);
    if (Object.keys(branchProbe).length === 0) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "invalid_path",
        person_id: personId,
        path_index: resolvedPath,
      });
    }
    this._state.persons.selectPath(personId, resolvedPath);

    const stage = this._state.persons.advanceQuest(personId, resolvedPath);
    const details: Record<string, unknown> = {
      person_id: personId,
      stage,
      path_index: resolvedPath,
      max_stage: PersonQuestService.MAX_STAGE,
      month: this._state.month,
    };
    let transformed: Record<string, unknown> = {};
    if (stage >= PersonQuestService.MAX_STAGE) {
      transformed = this._applyPath(personId, resolvedPath, details);
    }
    if (stage >= PersonQuestService.MAX_STAGE && this._state.player) {
      this._state.player.applyAttribute("reputation", 1);
      details.reward = "reputation_1";
      this._state.recordEvent("person_quest_completed", deepClone(details));
    } else {
      this._state.recordEvent("person_quest_advanced", deepClone(details));
    }
    this._state.advanceRevision();
    const result = StateResult.success(details).withEvent("person_quest_advanced", details);
    if (Object.keys(transformed).length > 0) {
      result.withEvent("person_path_transformed", deepClone(transformed));
    }
    return result;
  }

  settleMonthlyFollowers(): StateResult {
    if (this._state === null || !this._state.persons) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const resourcesBucket: Record<string, number> = {};
    const followers: Record<string, unknown>[] = [];
    const departed: string[] = [];
    let totalMoney = 0;

    for (const entry of this._state.persons.view()) {
      const personId = String(entry.person_id ?? "");
      if (personId.length === 0 || entry.alive !== true) {
        continue;
      }
      const selectedPath = toInt(entry.selected_path, -1);
      const resource = asDict(entry.monthly_resource);
      if (selectedPath < 0 && Object.keys(resource).length === 0) {
        continue;
      }
      const followerDetails: Record<string, unknown> = {
        person_id: personId,
        monthly_resource: deepClone(resource),
        demand_fulfilled: entry.demand_fulfilled === true,
      };
      if (Object.keys(resource).length > 0) {
        const produced = this._produceResources(personId, resource);
        followerDetails.produced = produced;
        totalMoney += toInt(produced.money, 0);
        for (const [resourceKey, amount] of Object.entries(produced)) {
          resourcesBucket[resourceKey] = (resourcesBucket[resourceKey] ?? 0) + toInt(amount, 0);
        }
      }
      if (entry.demand_fulfilled !== true) {
        const missed = this._state.persons.markDemandMissed(personId);
        followerDetails.demand_missed_months = missed;
        if (missed >= PersonState.DEMAND_GRACE_MONTHS) {
          this._state.persons.markDeparted(personId, "demand_unfulfilled");
          departed.push(personId);
          followerDetails.departed = true;
          this._state.recordEvent("follower_departed", {
            person_id: personId,
            reason: "demand_unfulfilled",
            month: this._state.month,
          });
        }
      }
      followers.push(followerDetails);
    }

    const details: Record<string, unknown> = {
      month: this._state.month,
      resources: resourcesBucket,
      followers,
      departed,
      money_gained: totalMoney,
      departed_count: departed.length,
    };
    this._state.recordEvent("follower_monthly_settled", deepClone(details));
    this._state.advanceRevision();
    return StateResult.success(details).withEvent("follower_monthly_settled", details);
  }

  private _applyPath(
    personId: string,
    pathIndex: number,
    details: Record<string, unknown>,
  ): Record<string, unknown> {
    if (this._state === null) {
      return {};
    }
    const before = this._state.persons.entry(personId);
    if (toInt(before.transformed_path, -1) === pathIndex) {
      return {};
    }
    const branch = this._state.persons.transform(personId, pathIndex);
    if (Object.keys(branch).length === 0) {
      return {};
    }
    const after = this._state.persons.entry(personId);
    const transformed: Record<string, unknown> = {
      person_id: personId,
      path_index: pathIndex,
      month: this._state.month,
      branch_name: String(branch.name ?? ""),
      origin_before: String(before.origin ?? ""),
      origin_after: String(after.origin ?? ""),
      craft_before: String(before.craft ?? ""),
      craft_after: String(after.craft ?? ""),
      attributes_before: deepClone(asDict(before.attributes)),
      attributes_after: deepClone(asDict(after.attributes)),
      monthly_resource: deepClone(asDict(after.monthly_resource)),
      death_trigger: String(after.death_trigger ?? ""),
      target_faction: String(branch.target_faction ?? ""),
    };
    details.transformed = deepClone(transformed);
    this._state.recordEvent("person_path_transformed", deepClone(transformed));
    return transformed;
  }

  private _produceResources(
    personId: string,
    resource: Record<string, unknown>,
  ): Record<string, number> {
    const produced: Record<string, number> = {};
    if (this._state === null) {
      return produced;
    }
    for (const [key, rawAmount] of Object.entries(resource)) {
      const amount = toInt(rawAmount, 0);
      if (amount === 0) {
        continue;
      }
      if (key === "money") {
        if (this._state.player) {
          this._state.player.earnMoney(amount, `follower_monthly:${personId}`);
          produced.money = amount;
        }
        continue;
      }
      if ((AttributeSet.ATTRIBUTES as readonly string[]).includes(key)) {
        const mutation = this._state.persons.applyAttribute(personId, key, amount);
        const delta = toInt(mutation.delta, 0);
        if (Object.keys(mutation).length > 0 && delta !== 0) {
          produced[key] = delta;
        }
      }
    }
    return produced;
  }
}
