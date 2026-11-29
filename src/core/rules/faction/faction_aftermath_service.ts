// Source: Myriad_Ruin/src/cards/rules/faction/faction_aftermath_service.gd

import { deepClone, isPlainObject, toInt } from "../../gdcompat";
import { RunFlags } from "../../state/run_flags";
import type { RunState } from "../../state/run_state";
import type { ExposureService } from "../exposure_service";

export class FactionAftermathService {
  static readonly SHADOW_AUDIT_EXPOSURE = 5;

  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  resolveMonthStart(exposureService: ExposureService | null = null): {
    ok: boolean;
    audits: Record<string, unknown>[];
    relations: Record<string, unknown>[];
    events: Record<string, unknown>[];
  } {
    const result = {
      ok: true,
      audits: [] as Record<string, unknown>[],
      relations: [] as Record<string, unknown>[],
      events: [] as Record<string, unknown>[],
    };
    if (this._state === null) {
      result.ok = false;
      return result;
    }
    this._resolveShadowAudits(exposureService, result);
    this._resolvePendingRelations(result);
    return result;
  }

  private _resolveShadowAudits(
    exposureService: ExposureService | null,
    result: {
      audits: Record<string, unknown>[];
      events: Record<string, unknown>[];
    },
  ): void {
    if (this._state === null) {
      return;
    }
    for (const factionId of Object.keys(this._state.factionDecks)) {
      const auditKey = `${RunFlags.PREFIX_FACTION_NEXT_AUDIT}${factionId}`;
      if (this._state.flags[auditKey] !== true) {
        continue;
      }
      const kindKey = `${RunFlags.PREFIX_FACTION_NEXT_AUDIT_KIND}${factionId}`;
      const auditKind = String(this._state.flags[kindKey] ?? "audit");
      let exposureTotal = 0;
      if (exposureService !== null) {
        const view = exposureService.apply(
          FactionAftermathService.SHADOW_AUDIT_EXPOSURE,
          "faction_audit",
          `faction_audit:${factionId}`,
          "audit",
          "faction",
        );
        exposureTotal = view.total;
      }
      delete this._state.flags[auditKey];
      delete this._state.flags[kindKey];
      const payload: Record<string, unknown> = {
        faction_id: factionId,
        audit_kind: auditKind,
        exposure: FactionAftermathService.SHADOW_AUDIT_EXPOSURE,
        exposure_total: exposureTotal,
        month: this._state.month,
      };
      this._state.recordEvent("faction_audit_triggered", payload);
      result.audits.push(deepClone(payload));
      result.events.push(deepClone(payload));
    }
  }

  private _resolvePendingRelations(result: {
    relations: Record<string, unknown>[];
    events: Record<string, unknown>[];
  }): void {
    if (this._state === null) {
      return;
    }
    const pending = this._state.flow.factionRelationsPending();
    for (const rawRelation of pending) {
      if (!isPlainObject(rawRelation)) {
        continue;
      }
      const factionA = String(rawRelation.faction_a ?? "");
      const factionB = String(rawRelation.faction_b ?? "");
      const delta = toInt(rawRelation.delta, 0);
      if (factionA.length === 0 || factionB.length === 0 || factionA === factionB || delta === 0) {
        continue;
      }
      const before = this._state.flow.factionRelation(factionA, factionB);
      const after = this._state.flow.applyFactionRelation(factionA, factionB, delta);
      const payload: Record<string, unknown> = {
        faction_a: factionA,
        faction_b: factionB,
        delta,
        before,
        after,
        month: this._state.month,
      };
      this._state.recordEvent("faction_relation_changed", payload);
      result.relations.push(deepClone(payload));
      result.events.push(deepClone(payload));
    }
    this._state.flow.setFactionRelationsPending([]);
  }
}
