// Source: Myriad_Ruin/src/cards/rules/vision/vision_service.gd

import type { RuleConfig } from "../../content/rule_config";
import type { RunState } from "../../state/run_state";
import { VisionState } from "../../state/vision_state";
import { FlawService } from "./flaw_service";

export class VisionService {
  static readonly FACTIONS: readonly string[] = ["yiti", "jiulv", "data_sanctum", "nantianmen"];
  static readonly NODE_BIAS: Record<string, readonly string[]> = {
    tavern: ["yiti"],
    escort: ["yiti"],
    study: ["jiulv"],
    brothel: ["data_sanctum"],
    yamen: ["nantianmen"],
    casino: [],
    black_market: [],
  };

  private _runState: RunState | null;
  private _ruleConfig: RuleConfig | null;

  constructor(runState: RunState | null, ruleConfig: RuleConfig | null = null) {
    this._runState = runState;
    this._ruleConfig = ruleConfig;
    if (this._ruleConfig === null && runState !== null) {
      this._ruleConfig = runState.ruleConfig;
    }
  }

  initializeOrigin(factionId: string): void {
    if (this._runState === null || !this._runState.vision) return;
    this._runState.vision.initializeOrigin(factionId);
  }

  revealLegacy(factionId: string): void {
    if (this._runState === null || !this._runState.vision || factionId.length === 0) return;
    this._runState.vision.reveal(factionId, VisionState.SOURCE_LEGACY, this._runState.month, -1);
  }

  isVisible(factionId: string): boolean {
    if (this._runState === null || !this._runState.vision) return false;
    return this._runState.vision.isVisible(factionId, this._runState.month);
  }

  visibleFactions(): string[] {
    const result: string[] = [];
    for (const factionId of VisionService.FACTIONS) {
      if (this.isVisible(factionId)) result.push(factionId);
    }
    return result;
  }

  grantClue(nodeId: string, month = -1): Record<string, unknown> {
    if (this._runState === null || !this._runState.vision) {
      return { ok: false, code: "VISION_UNAVAILABLE" };
    }
    const currentMonth = month < 0 ? this._runState.month : month;
    this._runState.vision.addNodeClue(nodeId);
    const factionId = this._pickFaction(nodeId);
    this._runState.vision.queueClue(factionId, nodeId, currentMonth + 1);
    this._runState.recordEvent("clue_obtained", {
      node_id: nodeId,
      faction_id: factionId,
      available_month: currentMonth + 1,
      month: currentMonth,
    });
    const result: Record<string, unknown> = {
      ok: true,
      node_id: nodeId,
      faction_id: factionId,
      available_month: currentMonth + 1,
    };
    const flaw = new FlawService(this._runState).collect(factionId);
    if (flaw.ok ?? false) {
      result.flaw = flaw;
    }
    return result;
  }

  private _pickFaction(nodeId: string): string {
    const rng = this._runState !== null ? this._runState.getRngStream("clues") : null;
    const unseen: string[] = [];
    const queued: string[] = [];
    for (const clue of this._runState!.vision.pendingClues()) {
      queued.push(String(clue.faction_id ?? ""));
    }
    for (const factionId of VisionService.FACTIONS) {
      if (
        !this._runState!.vision.isVisible(factionId, this._runState!.month) &&
        !queued.includes(factionId)
      ) {
        unseen.push(factionId);
      }
    }
    const pool: readonly string[] = unseen.length > 0 ? unseen : VisionService.FACTIONS;
    const biased: string[] = [];
    for (const candidate of VisionService.NODE_BIAS[nodeId] ?? []) {
      if (pool.includes(candidate)) biased.push(candidate);
    }
    if (rng === null) {
      return this._pickFrom(biased.length > 0 ? biased : pool);
    }
    const biasPercent = this._ruleConfig !== null ? this._ruleConfig.clueBiasPercent : 70.0;
    if (biased.length === 0 || rng.randf() * 100.0 >= biasPercent) {
      return this._pickFrom(pool);
    }
    return this._pickFrom(biased);
  }

  private _pickFrom(values: readonly string[]): string {
    if (values.length === 0) return "";
    const rng = this._runState !== null ? this._runState.getRngStream("clues") : null;
    let index = 0;
    if (rng !== null) {
      index = rng.randiRange(0, values.length - 1);
    }
    return values[index] ?? "";
  }

  advanceMonth(month: number): { delivered: Record<string, unknown>[]; darkened: string[] } {
    if (this._runState === null || !this._runState.vision) {
      return { delivered: [], darkened: [] };
    }
    const result = this._runState.vision.advanceMonth(month);
    for (const clue of result.delivered) {
      this._runState.recordEvent("clue_delivered", {
        faction_id: String(clue.faction_id ?? ""),
        node_id: String(clue.node_id ?? ""),
        month,
      });
    }
    for (const factionId of result.darkened) {
      this._runState.recordEvent("faction_vision_lost", {
        faction_id: String(factionId),
        month,
      });
    }
    return result;
  }

  maintain(factionId: string, month = -1): Record<string, unknown> {
    if (this._runState === null || !this._runState.vision) {
      return { ok: false, code: "VISION_UNAVAILABLE" };
    }
    const currentMonth = month < 0 ? this._runState.month : month;
    if (!this._runState.vision.maintain(factionId, currentMonth)) {
      return {
        ok: false,
        code: "VISION_MAINTAIN_NOT_APPLICABLE",
        faction_id: factionId,
      };
    }
    this._runState.recordEvent("faction_vision_maintained", {
      faction_id: factionId,
      until_month: currentMonth + 1,
      month: currentMonth,
    });
    return { ok: true, faction_id: factionId, until_month: currentMonth + 1 };
  }
}
