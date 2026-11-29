// Source: Myriad_Ruin/src/cards/rules/faction/faction_operation_service.gd

import { deepClone, toInt } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import { FactionContestService } from "./faction_contest_service";
import type { FactionDeckService } from "./faction_deck_service";

export class FactionOperationService {
  static readonly OP_INFILTRATE = "infiltrate";
  static readonly OP_TEAR = "tear";
  static readonly OP_DEFECT = "defect";
  static readonly OP_ANNEX = "annex";

  private _state: RunState | null;
  private _factionDeck: FactionDeckService | null;
  private _contest: FactionContestService | null;

  constructor(
    state: RunState | null,
    factionDeck: FactionDeckService | null = null,
    contest: FactionContestService | null = null,
  ) {
    this._state = state;
    this._factionDeck = factionDeck;
    this._contest = contest;
  }

  canPerform(operationId: string, targetFactionId: string): { ok: boolean; reason: string } {
    if (this._state === null) return { ok: false, reason: "run_not_started" };
    const target = this._state.getFactionDeck(targetFactionId);
    if (target === null || target.collapsed) {
      return { ok: false, reason: "target_unavailable" };
    }
    switch (operationId) {
      case FactionOperationService.OP_INFILTRATE:
        if (this._state.persons.assignedTo(targetFactionId).length === 0) {
          return { ok: false, reason: "requires_person_in_faction" };
        }
        break;
      case FactionOperationService.OP_TEAR:
        if (!this._state.player || this._state.player.attribute("intelligence") < 4) {
          return { ok: false, reason: "requires_intelligence_4" };
        }
        break;
      case FactionOperationService.OP_DEFECT:
        if (!this._state.player || this._state.player.attribute("reputation") < 5) {
          return { ok: false, reason: "requires_reputation_5" };
        }
        if (this._state.persons.assignedTo(targetFactionId).length === 0) {
          return { ok: false, reason: "requires_person_in_faction" };
        }
        break;
      case FactionOperationService.OP_ANNEX:
        if (target.pollution < 70) {
          return { ok: false, reason: "requires_target_pollution_70" };
        }
        break;
      default:
        return { ok: false, reason: "unsupported_operation" };
    }
    return { ok: true, reason: "" };
  }

  perform(
    attackerFactionId: string,
    targetFactionId: string,
    operationId: string,
  ): StateResult {
    const verdict = this.canPerform(operationId, targetFactionId);
    if (!verdict.ok || this._state === null) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, verdict);
    }
    const details: Record<string, unknown> = {
      operation_id: operationId,
      attacker_faction_id: attackerFactionId,
      target_faction_id: targetFactionId,
    };
    switch (operationId) {
      case FactionOperationService.OP_INFILTRATE:
        this._state.flow.setNextMonthPreview(targetFactionId, {
          forecast: "渗透：你提前看到了下月明牌。",
          source: "faction_operation",
          month: this._state.month,
        });
        details.preview_granted = true;
        break;
      case FactionOperationService.OP_TEAR:
        details.power = this._changePower(targetFactionId, -5, "operation_tear");
        this._setStance(targetFactionId, "hostile");
        break;
      case FactionOperationService.OP_DEFECT: {
        const people = this._state.persons.assignedTo(targetFactionId);
        const defector = people.length > 0 ? people[0]! : "";
        if (defector.length === 0) {
          return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
            reason: "requires_person_in_faction",
          });
        }
        this._state.persons.assign(defector, "", "defector");
        details.defector_id = defector;
        details.power = this._changePower(targetFactionId, -5, "operation_defect");
        this._setStance(targetFactionId, "hostile");
        break;
      }
      case FactionOperationService.OP_ANNEX: {
        if (this._contest === null) {
          return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED, {
            reason: "contest_service_unavailable",
          });
        }
        const contestResult = this._contest.contest(
          attackerFactionId,
          targetFactionId,
          FactionContestService.MODE_ANNEX,
        );
        if (!contestResult.ok) return contestResult;
        details.contest = deepClone(contestResult.details);
        break;
      }
    }
    this._state.advanceRevision();
    this._state.recordEvent("faction_operation_resolved", deepClone(details));
    return StateResult.success(details).withEvent("faction_operation_resolved", details);
  }

  private _changePower(factionId: string, amount: number, reason: string): Record<string, unknown> {
    const deck = this._state!.getFactionDeck(factionId);
    if (deck === null) return {};
    const result = deck.condition.applyPower(amount, reason, this._state!.month);
    const details = {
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

  private _setStance(factionId: string, stance: string): void {
    const deck = this._state!.getFactionDeck(factionId);
    if (deck !== null) {
      deck.condition.setStance(stance);
    }
  }
}
