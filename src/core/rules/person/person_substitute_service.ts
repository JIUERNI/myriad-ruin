// Source: Myriad_Ruin/src/cards/rules/person/person_substitute_service.gd

import { CardType, TargetKind } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { ContentUtils } from "../../content/content_utils";
import type { PlacementTargetDefinition } from "../../content/placement_target_definition";
import { asDict, deepClone, dictMerge, isPlainObject, toInt } from "../../gdcompat";
import { AttributeSet } from "../../state/attribute_set";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";
import type { PlacementCommitter } from "../placement/placement_committer";
import { PlacementRules } from "../placement/placement_rules";
import type { PlacementValidator } from "../placement/placement_validator";

export class PersonSubstituteService {
  static readonly ATTR_PHYSIQUE = "physique";

  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _validator: PlacementValidator | null;
  private _committer: PlacementCommitter | null;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    validator: PlacementValidator | null,
    committer: PlacementCommitter | null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._validator = validator;
    this._committer = committer;
  }

  validateSubstitution(
    instanceId: string,
    targetId: string,
    actorPersonId: string,
    position = 0,
  ): ValidationResult {
    const base: Record<string, unknown> = {
      instance_id: instanceId,
      target_id: targetId,
      actor_person_id: actorPersonId,
    };
    if (this._contentDb === null) {
      return PlacementRules.failure(CardErrorCodes.CONTENT_NOT_LOADED, base);
    }
    if (this._runState === null) {
      return PlacementRules.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    if (!this._runState.persons || actorPersonId.length === 0) {
      return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
        reason: "person_unavailable",
      });
    }
    if (!this._runState.persons.isAlive(actorPersonId)) {
      return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
        reason: "person_unavailable",
      });
    }
    const targetDefinition = this._contentDb.getTarget(targetId);
    if (targetDefinition === null) {
      return PlacementRules.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    if (
      targetDefinition.kind !== TargetKind.SLOT ||
      !targetDefinition.ownerId.startsWith("node.")
    ) {
      return PlacementRules.failure(CardErrorCodes.INVALID_TARGET_KIND, base, {
        reason: "substitute_requires_location_slot",
        target_kind: ContentUtils.targetKindToString(targetDefinition.kind),
      });
    }
    const instance = this._runState.getInstance(instanceId);
    if (instance === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base);
    }
    const card = this._contentDb.getCard(instance.definitionId);
    if (card === null) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_FOUND, base, {
        definition_id: instance.definitionId,
      });
    }
    if (card.type === CardType.DARK) {
      return PlacementRules.failure(CardErrorCodes.CARD_NOT_ALLOWED, base, {
        reason: "substitute_forbids_dark_card",
      });
    }
    const gate = this._slotAttributeGate(targetDefinition);
    const attributeName = String(gate.attribute ?? "");
    const minValue = toInt(gate.min, 0);
    const actorEntry = this._runState.persons.entry(actorPersonId);
    if (toInt(actorEntry.substitute_used_month, -1) === this._runState.month) {
      return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
        reason: "person_already_substituted_this_month",
        attribute: attributeName,
        required: minValue,
        month: this._runState.month,
      });
    }
    if (
      !this._runState.persons.canSubstitute(
        actorPersonId,
        attributeName,
        minValue,
        this._runState.month,
      )
    ) {
      return PlacementRules.failure(CardErrorCodes.REQUIREMENT_NOT_MET, base, {
        reason: "attribute_below_requirement",
        attribute: attributeName,
        required: minValue,
        month: this._runState.month,
      });
    }
    if (this._validator === null) {
      return PlacementRules.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    const placementCheck = this._validator.validate(instanceId, targetId, position, {
      actor_person_id: actorPersonId,
    });
    if (!placementCheck.ok) {
      dictMerge(placementCheck.details, base, true);
      return placementCheck;
    }
    const details = deepClone(placementCheck.details);
    dictMerge(details, base, true);
    details.attribute = attributeName;
    details.required = minValue;
    details.attributes = this._runState.persons.personAttributes(actorPersonId);
    return ValidationResult.success(details);
  }

  substitute(
    instanceId: string,
    targetId: string,
    actorPersonId: string,
    position = 0,
  ): StateResult {
    const validation = this.validateSubstitution(instanceId, targetId, actorPersonId, position);
    if (!validation.ok || this._runState === null || this._committer === null) {
      return StateResult.failure(validation.code, validation.details);
    }
    const playerBefore: Record<string, number> = this._runState.player
      ? this._runState.player.attributesView()
      : {};
    const result = this._committer.commit(instanceId, targetId, position, {
      actor_person_id: actorPersonId,
    });
    if (!result.ok) {
      return result;
    }
    const usedMarked = this._runState.persons.markSubstituteUsed(
      actorPersonId,
      this._runState.month,
    );
    const resolution = result.resolution;
    const outcome = String(resolution.outcome ?? "");
    let penalties: Record<string, unknown> = {};
    if (outcome === "failure") {
      penalties = this._transferFailurePenalties(actorPersonId, playerBefore, resolution);
    }
    let personDead = false;
    const personAttrs = this._runState.persons.personAttributes(actorPersonId);
    if (toInt(personAttrs[PersonSubstituteService.ATTR_PHYSIQUE], 0) <= 0) {
      personDead = this._runState.persons.markDead(actorPersonId, false);
    }
    const details = deepClone(result.details);
    details.actor_person_id = actorPersonId;
    details.substitute_used_month = this._runState.month;
    details.substitute_used = usedMarked;
    details.person_penalties = deepClone(penalties);
    details.person_dead = personDead;

    const eventPayload: Record<string, unknown> = {
      person_id: actorPersonId,
      target_id: targetId,
      instance_id: instanceId,
      outcome,
      month: this._runState.month,
      penalties: deepClone(penalties),
      person_dead: personDead,
    };
    this._runState.recordEvent("person_substitute_resolved", deepClone(eventPayload));
    if (personDead) {
      this._runState.recordEvent("person_substitute_death", {
        person_id: actorPersonId,
        death_trigger: String(this._runState.persons.entry(actorPersonId).death_trigger ?? ""),
        month: this._runState.month,
      });
    }
    this._runState.advanceRevision();
    const finalResult = StateResult.success(details, result.events);
    finalResult.resolution = deepClone(resolution);
    finalResult.withEvent("person_substitute_resolved", eventPayload);
    return finalResult;
  }

  private _slotAttributeGate(
    targetDefinition: PlacementTargetDefinition,
  ): { attribute: string; min: number } {
    const checkSpec = targetDefinition.checkSpec;
    if (Object.keys(checkSpec).length > 0 && String(checkSpec.type ?? "") === "threshold") {
      const checkAttribute = String(checkSpec.attribute ?? "");
      if ((AttributeSet.ATTRIBUTES as readonly string[]).includes(checkAttribute)) {
        return {
          attribute: checkAttribute,
          min: toInt(checkSpec.difficulty, 0),
        };
      }
    }
    const requirements = targetDefinition.requirements;
    if ("attribute" in requirements) {
      const requirementAttribute = String(requirements.attribute ?? "");
      if ((AttributeSet.ATTRIBUTES as readonly string[]).includes(requirementAttribute)) {
        return {
          attribute: requirementAttribute,
          min: toInt(requirements.min, 0),
        };
      }
    }
    return { attribute: "", min: 0 };
  }

  private _transferFailurePenalties(
    actorPersonId: string,
    playerBefore: Record<string, number>,
    resolution: Record<string, unknown>,
  ): Record<string, unknown> {
    const penalties: Record<string, unknown> = {};
    if (this._runState === null || !this._runState.player) {
      return penalties;
    }
    const reverted: Record<string, boolean> = {};
    const rawEffects = resolution.effects;
    if (Array.isArray(rawEffects)) {
      for (const rawEffect of rawEffects) {
        if (!isPlainObject(rawEffect)) {
          continue;
        }
        if (rawEffect.applied !== true) {
          continue;
        }
        const attributeName = String(rawEffect.attribute ?? "");
        if (
          attributeName.length === 0 ||
          !(AttributeSet.ATTRIBUTES as readonly string[]).includes(attributeName)
        ) {
          continue;
        }
        const delta = toInt(rawEffect.delta, 0);
        if (delta >= 0) {
          continue;
        }
        if (!reverted[attributeName]) {
          const beforeValue = toInt(rawEffect.before, toInt(playerBefore[attributeName], 0));
          this._runState.player.forceAttribute(attributeName, beforeValue);
          reverted[attributeName] = true;
          this._mergePersonPenalty(penalties, actorPersonId, attributeName, delta, beforeValue);
        } else {
          this._mergePersonPenalty(penalties, actorPersonId, attributeName, delta, 0);
        }
      }
    }
    if (Object.keys(penalties).length > 0) {
      return penalties;
    }
    for (const attributeName of AttributeSet.ATTRIBUTES) {
      const beforeValue = toInt(playerBefore[attributeName], 0);
      const afterValue = toInt(this._runState.attributes[attributeName], beforeValue);
      if (afterValue >= beforeValue) {
        continue;
      }
      this._runState.player.forceAttribute(attributeName, beforeValue);
      this._mergePersonPenalty(
        penalties,
        actorPersonId,
        attributeName,
        afterValue - beforeValue,
        beforeValue,
      );
    }
    return penalties;
  }

  private _mergePersonPenalty(
    penalties: Record<string, unknown>,
    actorPersonId: string,
    attributeName: string,
    delta: number,
    playerBeforeValue: number,
  ): void {
    if (this._runState === null) {
      return;
    }
    const mutation = this._runState.persons.applyAttribute(actorPersonId, attributeName, delta);
    if (Object.keys(mutation).length === 0) {
      return;
    }
    if (!(attributeName in penalties)) {
      penalties[attributeName] = {
        player_before: playerBeforeValue,
        player_restored: playerBeforeValue,
        person_before: toInt(mutation.before, 0),
        person_after: toInt(mutation.after, 0),
        person_delta: 0,
      };
    }
    const record = asDict(penalties[attributeName]);
    record.person_after = toInt(mutation.after, 0);
    record.person_delta = toInt(record.person_delta, 0) + toInt(mutation.delta, 0);
  }
}
