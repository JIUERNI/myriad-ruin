// Source: Myriad_Ruin/src/cards/rules/faction/faction_intel_service.gd

import type { ContentDB } from "../../content/content_db";
import { asDict, deepClone } from "../../gdcompat";
import { FlowState } from "../../state/flow_state";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import { FlawService } from "../vision/flaw_service";

export class FactionIntelService {
  static readonly LAST_MONTH_PREFIX = "faction_intel:";

  private _state: RunState | null;
  private _content: ContentDB | null;

  constructor(state: RunState | null, content: ContentDB | null = null) {
    this._state = state;
    this._content = content;
  }

  canGather(factionId: string): { ok: boolean; reason: string } {
    if (this._state === null) {
      return { ok: false, reason: "run_not_started" };
    }
    const deck = this._state.getFactionDeck(factionId);
    if (deck === null || deck.collapsed) {
      return { ok: false, reason: "faction_unavailable" };
    }
    if (this._state.flow.lastMonth(FactionIntelService.LAST_MONTH_PREFIX + factionId) === this._state.month) {
      return { ok: false, reason: "already_gathered_this_month" };
    }
    return { ok: true, reason: "" };
  }

  gather(factionId: string): StateResult {
    const verdict = this.canGather(factionId);
    if (!verdict.ok || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, verdict);
    }
    const deck = this._state.getFactionDeck(factionId)!;
    const faceUp: Record<string, unknown> =
      deck.faceUp !== null
        ? {
            card_id: deck.faceUp.cardId,
            entry_id: deck.faceUp.entryId,
          }
        : {};
    const preview = deepClone(
      asDict(this._state.flow.value(`${FlowState.PREFIX_NEXT_MONTH_PREVIEW}${factionId}`, {})),
    );
    const flawResult = new FlawService(this._state).collect(factionId);
    const collectedFlaws = this._state.vision ? this._state.vision.flaws(factionId) : [];
    const allFlaws = this._state.vision ? this._state.vision.hasAllFlaws(factionId) : false;
    let forecastMasked = false;
    if ("forecast" in preview) {
      const rawForecast = String(preview.forecast ?? "");
      const maskedForecast = FlawService.formatForecast(rawForecast, deck.pollution, allFlaws);
      if (maskedForecast !== rawForecast) {
        preview.forecast = maskedForecast;
        forecastMasked = true;
      }
    }
    const details: Record<string, unknown> = {
      faction_id: factionId,
      month: this._state.month,
      stance: deck.condition.stance(),
      pollution: deck.pollution,
      power: deck.condition.power(),
      face_up: faceUp,
      preview,
      flaw: flawResult,
      flaws: FlawService.flawTexts(factionId, collectedFlaws),
      flaw_count: collectedFlaws.length,
      flaw_total: FlawService.FLAW_TOTAL,
      flaw_conclusion: allFlaws ? FlawService.conclusionFor(factionId) : "",
      forecast_masked: forecastMasked,
    };
    this._state.lastFactionIntel = deepClone(details);
    this._state.flow.setLastMonth(
      `${FactionIntelService.LAST_MONTH_PREFIX}${factionId}`,
      this._state.month,
    );
    this._state.advanceRevision();
    this._state.recordEvent("faction_intel_gathered", deepClone(details));
    return StateResult.success(details).withEvent("faction_intel_gathered", details);
  }

  view(factionId: string): Record<string, unknown> {
    const deck = this._state !== null ? this._state.getFactionDeck(factionId) : null;
    if (deck === null || this._state === null) return {};
    const collectedFlaws = this._state.vision ? this._state.vision.flaws(factionId) : [];
    const allFlaws = this._state.vision ? this._state.vision.hasAllFlaws(factionId) : false;
    return {
      stance: deck.condition.stance(),
      pollution: deck.pollution,
      power: deck.condition.power(),
      flaws: FlawService.flawTexts(factionId, collectedFlaws),
      flaw_count: collectedFlaws.length,
      flaw_total: FlawService.FLAW_TOTAL,
      flaw_conclusion: allFlaws ? FlawService.conclusionFor(factionId) : "",
      gathered_this_month:
        this._state.flow.lastMonth(`${FactionIntelService.LAST_MONTH_PREFIX}${factionId}`) ===
        this._state.month,
    };
  }
}
