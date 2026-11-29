// Source: Myriad_Ruin/src/cards/rules/faction/faction_contest_service.gd

import { deepClone, toInt } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import type { FactionDeckService } from "./faction_deck_service";
import { PowerContestResolver } from "./power_contest_resolver";
import { SectTournamentService } from "./sect_tournament_service";

export class FactionContestService {
  static readonly MODE_DUEL = "duel";
  static readonly MODE_RAID = "raid";
  static readonly MODE_PURGE = "purge";
  static readonly MODE_ANNEX = "annex";

  private _state: RunState | null;
  private _factionDeck: FactionDeckService | null;

  constructor(state: RunState | null, factionDeck: FactionDeckService | null = null) {
    this._state = state;
    this._factionDeck = factionDeck;
  }

  compete(attackerId: string, defenderId: string, mode: string): StateResult {
    return this.contest(attackerId, defenderId, mode);
  }

  tournamentService(): SectTournamentService {
    return new SectTournamentService(this._state, this._factionDeck);
  }

  contest(attackerId: string, defenderId: string, mode: string): StateResult {
    if (this._state === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (attackerId === defenderId) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "same_faction",
      });
    }
    const attacker = this._state.getFactionDeck(attackerId);
    const defender = this._state.getFactionDeck(defenderId);
    if (attacker === null || defender === null) {
      return StateResult.failure(CardErrorCodes.TARGET_NOT_FOUND, {
        attacker_id: attackerId,
        defender_id: defenderId,
      });
    }
    if (attacker.collapsed || defender.collapsed) {
      return StateResult.failure(CardErrorCodes.FACTION_DECK_COLLAPSED, {
        attacker_id: attackerId,
        defender_id: defenderId,
      });
    }
    if (
      mode === FactionContestService.MODE_ANNEX &&
      (attacker.pollution < 70 || defender.pollution < 70)
    ) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "annex_requires_both_polluted",
        attacker_pollution: attacker.pollution,
        defender_pollution: defender.pollution,
      });
    }

    const verdict = PowerContestResolver.compare(attacker.condition.power(), defender.condition);
    const effects = verdict.passed
      ? this._applyWin(attackerId, defenderId, mode)
      : this._applyLoss(attackerId, defenderId, mode);

    const details: Record<string, unknown> = {
      mode,
      attacker_id: attackerId,
      defender_id: defenderId,
      passed: verdict.passed,
      reason: verdict.reason,
      attacker_power: verdict.attacker_power,
      defender_power: verdict.defender_power,
      effects,
    };
    this._state.advanceRevision();
    this._state.recordEvent("faction_contest_resolved", deepClone(details));
    return StateResult.success(details).withEvent("faction_contest_resolved", details);
  }

  private _applyWin(
    attackerId: string,
    defenderId: string,
    mode: string,
  ): Record<string, unknown>[] {
    const effects: Record<string, unknown>[] = [];
    switch (mode) {
      case FactionContestService.MODE_DUEL:
        effects.push(this._power(attackerId, 5, "contest_win"));
        effects.push(this._power(defenderId, -10, "contest_loss"));
        break;
      case FactionContestService.MODE_RAID:
        effects.push(this._power(attackerId, 3, "raid_win"));
        effects.push(this._power(defenderId, -10, "raid_loss"));
        effects.push(this._pollution(defenderId, 10, "raid"));
        this._setStance(defenderId, "hostile");
        break;
      case FactionContestService.MODE_PURGE:
        effects.push(this._power(attackerId, 5, "purge_win"));
        effects.push(this._power(defenderId, -15, "purge"));
        this._setStance(defenderId, "hostile");
        break;
      case FactionContestService.MODE_ANNEX:
        effects.push(this._power(attackerId, 10, "annex_win"));
        effects.push(this._collapse(defenderId));
        this._setStance(attackerId, "hostile");
        this._setStance(defenderId, "hostile");
        break;
    }
    return effects;
  }

  private _applyLoss(
    attackerId: string,
    defenderId: string,
    mode: string,
  ): Record<string, unknown>[] {
    const effects: Record<string, unknown>[] = [];
    switch (mode) {
      case FactionContestService.MODE_DUEL:
        effects.push(this._power(attackerId, -5, "contest_loss"));
        break;
      case FactionContestService.MODE_RAID:
        effects.push(this._power(attackerId, -5, "raid_loss"));
        effects.push(this._pollution(attackerId, 5, "raid_backfire"));
        break;
      case FactionContestService.MODE_PURGE:
        effects.push(this._power(attackerId, -10, "purge_loss"));
        break;
      case FactionContestService.MODE_ANNEX:
        effects.push(this._power(attackerId, -10, "annex_loss"));
        effects.push(this._pollution(attackerId, 10, "annex_backfire"));
        this._setStance(defenderId, "hostile");
        break;
    }
    return effects;
  }

  private _power(factionId: string, amount: number, reason: string): Record<string, unknown> {
    const deck = this._state!.getFactionDeck(factionId);
    if (deck === null) {
      return { kind: "power", faction_id: factionId, applied: false };
    }
    const result = deck.condition.applyPower(amount, reason, this._state!.month);
    const details: Record<string, unknown> = {
      kind: "power",
      faction_id: factionId,
      applied: result.ok,
      from: toInt(result.details.from, 0),
      to: toInt(result.details.to, 0),
      delta: toInt(result.details.delta, 0),
    };
    this._state!.recordEvent("faction_power_changed", {
      faction_id: factionId,
      from: details.from,
      to: details.to,
      delta: details.delta,
      reason,
      month: this._state!.month,
    });
    return details;
  }

  private _pollution(
    factionId: string,
    amount: number,
    reason: string,
  ): Record<string, unknown> {
    if (this._factionDeck === null) {
      return { kind: "pollution", faction_id: factionId, applied: false };
    }
    const result = this._factionDeck.applyPollution(factionId, amount, true);
    return {
      kind: "pollution",
      faction_id: factionId,
      applied: Boolean(result.ok ?? false),
      amount,
      reason,
      pollution: toInt(result.pollution, 0),
      collapsed: Boolean(result.collapsed ?? false),
    };
  }

  private _collapse(factionId: string): Record<string, unknown> {
    if (this._factionDeck === null) {
      return { kind: "collapse", faction_id: factionId, applied: false };
    }
    const result = this._factionDeck.applyPollution(factionId, 100, true);
    return {
      kind: "collapse",
      faction_id: factionId,
      applied: Boolean(result.ok ?? false),
      collapsed: Boolean(result.collapsed ?? false),
    };
  }

  private _setStance(factionId: string, stance: string): void {
    const deck = this._state!.getFactionDeck(factionId);
    if (deck !== null) {
      deck.condition.setStance(stance);
    }
  }
}
