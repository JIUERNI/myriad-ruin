// Source: Myriad_Ruin/src/cards/rules/person/personnel_service.gd

import { CardType } from "../../content/card_context_enum";
import type { CardDefinition } from "../../content/card_definition";
import type { ContentDB } from "../../content/content_db";
import { asDict, deepClone, toFloat, toInt } from "../../gdcompat";
import { RngStream } from "../../rng/rng_stream";
import { CardInstance } from "../../state/card_instance";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import type { TargetState } from "../../state/target_state";
import { CardErrorCodes } from "../error_codes";
import type { ExposureService } from "../exposure_service";
import type { FactionDeckService } from "../faction/faction_deck_service";
import { CheckExecutor } from "../resolution/check_executor";

export class PersonnelService {
  static readonly FACTION_GATES: Record<string, number> = {
    yiti: 1,
    data_sanctum: 2,
    jiulv: 3,
    nantianmen: 4,
  };

  static readonly FACTION_REQUIREMENTS: Record<
    string,
    { origin: string; craft: string }
  > = {
    yiti: { origin: "", craft: "hand" },
    data_sanctum: { origin: "", craft: "witness" },
    jiulv: { origin: "dao", craft: "copy" },
    nantianmen: { origin: "registered", craft: "clerk" },
  };

  private _state: RunState | null;
  private _content: ContentDB | null;
  private _exposure: ExposureService | null;
  private _factionDeck: FactionDeckService | null;

  constructor(
    state: RunState | null,
    content: ContentDB | null,
    exposure: ExposureService | null = null,
    factionDeck: FactionDeckService | null = null,
  ) {
    this._state = state;
    this._content = content;
    this._exposure = exposure;
    this._factionDeck = factionDeck;
  }

  preview(definition: CardDefinition | null, factionId: string): Record<string, unknown> {
    if (definition === null || this._state === null || !this._state.player) {
      return { valid: false, reason: "definition_missing" };
    }
    const spec: Record<string, unknown> = {
      type: "probability",
      attribute: "reputation",
      difficulty: toInt(PersonnelService.FACTION_GATES[factionId], 6),
    };
    const adjustments = this._adjustments(definition, factionId);
    const context: Record<string, unknown> = {
      attributes: this._state.attributes,
      modifiers: [],
      person_adjustments: adjustments,
    };
    const result = new CheckExecutor(this._state.ruleConfig).preview(spec, context);
    result.faction_id = factionId;
    result.person_adjustments = deepClone(adjustments);
    return result;
  }

  assign(
    instanceId: string,
    factionId: string,
    fromPlacement = false,
    targetState: TargetState | null = null,
  ): StateResult {
    if (this._state === null || this._content === null || !this._state.player) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (!fromPlacement && !this._state.isInHand(instanceId)) {
      return StateResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        instance_id: instanceId,
      });
    }
    const instance = this._state.getInstance(instanceId);
    const definition = instance !== null ? this._content.getCard(instance.definitionId) : null;
    if (
      definition === null ||
      (definition.type !== CardType.PERSON && definition.type !== CardType.CONTACT)
    ) {
      return StateResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        instance_id: instanceId,
        reason: "personnel_requires_person_card",
      });
    }
    if (this._state.persons.assignedTo(factionId).length >= 1) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "faction_personnel_full",
        faction_id: factionId,
      });
    }
    const prepared = this.preview(definition, factionId);
    if (!(prepared.valid ?? false)) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, prepared);
    }
    const chance = toFloat(prepared.chance_percent, 0.0);
    let rng = this._state.getRngStream("personnel");
    if (rng === null) {
      rng = new RngStream(this._state.rootSeed, "personnel");
      this._state.rngStreams.personnel = rng;
    }
    const roll = rng.randf() * 100.0;
    const passed = roll < chance;
    const adjustments = this._adjustments(definition, factionId);
    const rejected =
      !passed &&
      (toInt(adjustments.origin_mismatch, 0) > 0 || toInt(adjustments.craft_below, 0) > 0);
    const pollutionThreshold =
      this._state.ruleConfig !== null
        ? this._state.ruleConfig.personDetectionPollutionThreshold
        : 30;
    const targetPollution = this._targetPollution(factionId);
    const identifiedByPollution = rejected && targetPollution >= pollutionThreshold;
    const outcome = passed
      ? "accepted"
      : identifiedByPollution || !rejected
        ? "identified"
        : "rejected";

    const details: Record<string, unknown> = {
      faction_id: factionId,
      instance_id: instanceId,
      outcome,
      difficulty: toInt(prepared.difficulty, 0),
      chance_percent: chance,
      roll_percent: roll,
      adjustments: deepClone(adjustments),
      pollution: targetPollution,
      pollution_threshold: pollutionThreshold,
      identified_by_pollution: identifiedByPollution,
    };

    if (outcome === "accepted") {
      this._state.persons.add(instanceId, definition.id, definition.typeProfile);
      this._state.persons.assign(instanceId, factionId);
      const guarantor = String(definition.typeProfile.guarantor ?? "");
      if (guarantor.length > 0) {
        this._state.ranks.addGuarantor(guarantor);
      }
      this._removePersonCard(instanceId, instance);
      if (guarantor.length > 0) {
        this._state.persons.setGuarantor(instanceId, guarantor);
      }
      this._setStance(factionId, "friendly");
    } else if (outcome === "rejected") {
      this._applyExposure(2, "personnel_rejected", factionId);
      this._setStance(factionId, "hostile");
      if (fromPlacement) {
        this._returnPlacementCard(instanceId, targetState);
      }
    } else {
      this._removePersonCard(instanceId, instance);
      this._applyExposure(8, "personnel_identified", factionId);
      if (this._factionDeck !== null) {
        this._factionDeck.applyPollution(factionId, -2, true);
      }
      this._setStance(factionId, "hostile");
    }

    this._state.advanceRevision();
    this._state.recordEvent("personnel_assignment", deepClone(details));
    return StateResult.success(details).withEvent("personnel_assignment", details);
  }

  private _targetPollution(factionId: string): number {
    const deck = this._state !== null ? this._state.getFactionDeck(factionId) : null;
    return deck !== null ? deck.pollution : 0;
  }

  private _adjustments(
    definition: CardDefinition,
    factionId: string,
  ): Record<string, number> {
    const profile = definition.typeProfile;
    const requirements = PersonnelService.FACTION_REQUIREMENTS[factionId] ?? {
      origin: "",
      craft: "",
    };
    const origin = String(profile.origin ?? "");
    const craft = String(profile.craft ?? "");
    const guarantor = String(profile.guarantor ?? "");
    const requiredOrigin = requirements.origin;
    const requiredCraft = requirements.craft;
    const originMismatch = requiredOrigin.length > 0 && origin !== requiredOrigin ? 1 : 0;
    const craftBelow = requiredCraft.length > 0 && craft !== requiredCraft ? 1 : 0;
    const suspicious =
      String(profile.background ?? "") === "suspicious" ||
      (origin.length === 0 && guarantor.length === 0)
        ? 1
        : 0;
    return {
      origin_mismatch: originMismatch,
      craft_below: craftBelow,
      suspicious_background: suspicious,
    };
  }

  private _returnPlacementCard(instanceId: string, targetState: TargetState | null): void {
    const instance = this._state !== null ? this._state.getInstance(instanceId) : null;
    if (instance !== null) {
      instance.zone = CardInstance.ZONE_HAND;
      instance.state = CardInstance.STATE_IDLE;
      instance.placementTargetId = "";
    }
    if (!this._state!.isInHand(instanceId)) {
      this._state!.addToHand(instanceId);
    }
    if (targetState !== null) {
      targetState.release(instanceId);
    }
  }

  private _removePersonCard(instanceId: string, instance: CardInstance | null): void {
    this._state!.removeFromHand(instanceId);
    if (instance !== null) {
      instance.zone = CardInstance.ZONE_DESTROYED;
      instance.state = CardInstance.STATE_DESTROYED;
      instance.placementTargetId = "";
    }
  }

  private _setStance(factionId: string, stance: string): void {
    if (this._state === null) return;
    const deck = this._state.getFactionDeck(factionId);
    if (deck !== null) {
      deck.condition.setStance(stance);
    }
  }

  private _applyExposure(amount: number, source: string, factionId: string): void {
    if (this._exposure === null || this._state === null) return;
    const view = this._exposure.apply(amount, source, factionId, "on_commit", "personnel");
    this._state.recordEvent("exposure_applied", {
      amount,
      total: view.total,
      month_delta: view.monthDelta,
      source_id: source,
      faction_id: factionId,
      timing: "on_commit",
    });
  }
}

export { asDict };
