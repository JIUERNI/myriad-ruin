// Source: Myriad_Ruin/src/cards/rules/faction/faction_stance_service.gd

import type { RunState } from "../../state/run_state";

export class FactionStanceService {
  static readonly RECOVERY_POLLUTION_THRESHOLD = 30;
  static readonly RECOVERY_REPUTATION_REQUIRED = 5;

  private _state: RunState | null;

  constructor(state: RunState | null) {
    this._state = state;
  }

  recoverNeutral(): string[] {
    const recovered: string[] = [];
    if (this._state === null || !this._state.player) return recovered;
    if (this._state.player.attribute("reputation") < FactionStanceService.RECOVERY_REPUTATION_REQUIRED) {
      return recovered;
    }
    for (const deck of this._state.getFactionDecks()) {
      if (deck === null || deck.collapsed) continue;
      if (deck.condition.stance() !== "hostile") continue;
      if (deck.pollution >= FactionStanceService.RECOVERY_POLLUTION_THRESHOLD) continue;
      deck.condition.setStance("neutral");
      recovered.push(deck.factionId);
      this._state.recordEvent("faction_stance_recovered", {
        faction_id: deck.factionId,
        stance: "neutral",
        month: this._state.month,
      });
    }
    return recovered;
  }
}
