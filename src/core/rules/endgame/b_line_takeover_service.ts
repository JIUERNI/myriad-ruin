// Source: Myriad_Ruin/src/cards/rules/endgame/b_line_takeover_service.gd

import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import { StageService } from "../stage/stage_service";

export class BLineTakeoverService {
  static readonly PRESSURE_MAX = 3;
  static readonly LOW_POLLUTION_THRESHOLD = 30;
  static readonly COUNTER_EVIDENCE_REQUIRED = 3;
  static readonly COUNTER_REPUTATION_REQUIRED = 5;

  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  onMonthEnd(): Record<string, unknown> {
    if (this._state === null || !this._state.endgame) {
      return { ok: false, reason: "run_not_started" };
    }
    if (this._state.worldStage === StageService.EARLY) {
      return {
        ok: true,
        pressure: this._state.endgame.takeoverPressure(),
        changed: false,
      };
    }
    if (this._allFactionsBelow(BLineTakeoverService.LOW_POLLUTION_THRESHOLD)) {
      const hadPressure = this._state.endgame.takeoverPressure() > 0;
      this._state.endgame.resetTakeoverPressure();
      if (hadPressure) {
        this._state.recordEvent("b_line_takeover_pressure_reset", {
          month: this._state.month,
        });
      }
      return { ok: true, pressure: 0, changed: hadPressure };
    }
    const before = this._state.endgame.takeoverPressure();
    const after = this._state.endgame.addTakeoverPressure(1);
    if (after !== before) {
      this._state.recordEvent("b_line_takeover_pressure_changed", {
        month: this._state.month,
        from: before,
        to: after,
      });
    }
    if (before < 1 && after >= 1) {
      this._state.recordEvent("b_line_takeover_warning", {
        month: this._state.month,
        pressure: after,
      });
    }
    if (before < BLineTakeoverService.PRESSURE_MAX && after >= BLineTakeoverService.PRESSURE_MAX) {
      this._state.recordEvent("b_line_takeover_active", {
        month: this._state.month,
        pressure: after,
      });
    }
    return { ok: true, pressure: after, changed: after !== before };
  }

  counter(): StateResult {
    if (this._state === null || !this._state.endgame) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    const evidence = this._state.endgame.evidenceIds().length;
    const reputation = this._state.player ? this._state.player.attribute("reputation") : 0;
    if (
      evidence < BLineTakeoverService.COUNTER_EVIDENCE_REQUIRED &&
      reputation < BLineTakeoverService.COUNTER_REPUTATION_REQUIRED
    ) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "requires_evidence_or_reputation",
        evidence_required: BLineTakeoverService.COUNTER_EVIDENCE_REQUIRED,
        reputation_required: BLineTakeoverService.COUNTER_REPUTATION_REQUIRED,
        evidence,
        reputation,
      });
    }
    const before = this._state.endgame.takeoverPressure();
    this._state.endgame.resetTakeoverPressure();
    this._state.advanceRevision();
    const details = {
      from: before,
      to: 0,
      month: this._state.month,
    };
    this._state.recordEvent("b_line_takeover_countered", details);
    return StateResult.success(details).withEvent("b_line_takeover_countered", details);
  }

  view(): Record<string, unknown> {
    if (this._state === null || !this._state.endgame) {
      return { pressure: 0, active: false };
    }
    return {
      pressure: this._state.endgame.takeoverPressure(),
      max: BLineTakeoverService.PRESSURE_MAX,
      active: this._state.endgame.bLineTakeoverActive(),
    };
  }

  private _allFactionsBelow(threshold: number): boolean {
    if (this._state === null || Object.keys(this._state.factionDecks).length === 0) {
      return false;
    }
    for (const factionId of Object.keys(this._state.factionDecks)) {
      const deck = this._state.getFactionDeck(factionId);
      if (deck === null || deck.collapsed || deck.pollution >= threshold) {
        return false;
      }
    }
    return true;
  }
}
