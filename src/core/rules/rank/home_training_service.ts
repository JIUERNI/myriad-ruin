// Source: Myriad_Ruin/src/cards/rules/rank/home_training_service.gd

import { deepClone, toInt } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";
import type { ExposureService } from "../exposure_service";

export class HomeTrainingService {
  static readonly TRAIN_EXERCISE = "exercise";
  static readonly TRAIN_READ = "read";
  static readonly TRAIN_MEDITATE = "meditate";
  static readonly TRAIN_SOCIALIZE = "socialize";

  static readonly TRAININGS: readonly string[] = [
    HomeTrainingService.TRAIN_EXERCISE,
    HomeTrainingService.TRAIN_READ,
    HomeTrainingService.TRAIN_MEDITATE,
    HomeTrainingService.TRAIN_SOCIALIZE,
  ];

  private _state: RunState | null;
  private _exposure: ExposureService | null;

  constructor(state: RunState | null, exposure: ExposureService | null = null) {
    this._state = state;
    this._exposure = exposure;
  }

  isOrigin(factionId: string): boolean {
    return (
      this._state !== null &&
      Boolean(this._state.vision) &&
      this._state.vision.originFaction() === factionId
    );
  }

  moneyCost(trainingId: string): number {
    return trainingId === HomeTrainingService.TRAIN_SOCIALIZE ? 1 : 0;
  }

  train(factionId: string, trainingId: string): StateResult {
    if (this._state === null || !this._state.player) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (!this.isOrigin(factionId)) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "training_requires_origin_faction",
        faction_id: factionId,
      });
    }
    if (!HomeTrainingService.TRAININGS.includes(trainingId)) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: "unknown_training",
        training_id: trainingId,
      });
    }
    const details: Record<string, unknown> = {
      faction_id: factionId,
      training_id: trainingId,
      month: this._state.month,
    };
    switch (trainingId) {
      case HomeTrainingService.TRAIN_EXERCISE:
        this._applyAttribute("physique", 1, details);
        break;
      case HomeTrainingService.TRAIN_READ:
        this._applyAttribute("intelligence", 1, details);
        break;
      case HomeTrainingService.TRAIN_MEDITATE:
        this._applyAttribute("immortal_art", 1, details);
        if (this._exposure !== null) {
          const view = this._exposure.applyFlat(
            1,
            "home_training_meditate",
            factionId,
            "on_commit",
            "training",
          );
          details.exposure = view.total;
        }
        break;
      case HomeTrainingService.TRAIN_SOCIALIZE:
        this._applyAttribute("reputation", 1, details);
        break;
    }
    this._state.advanceRevision();
    this._state.recordEvent("home_training_completed", deepClone(details));
    return StateResult.success(details).withEvent("home_training_completed", details);
  }

  private _applyAttribute(
    attribute: string,
    amount: number,
    details: Record<string, unknown>,
  ): void {
    if (this._state === null) {
      return;
    }
    const softCap =
      this._state.ruleConfig !== null ? this._state.ruleConfig.attributeSlotSoftCap : -1;
    const result = this._state.player.applyAttribute(attribute, amount, softCap);
    details.attribute = attribute;
    details.attribute_before = toInt(result.details.before, 0);
    details.attribute_after = toInt(result.details.after, 0);
    details.capped_by_soft_cap = result.details.capped_by_soft_cap === true;
  }

  /** 练人物：跟主角同一套流程，只是练的是他（2026-11-28）。 */
  trainPerson(factionId: string, personId: string, trainingId: string): StateResult {
    if (this._state === null || this._state.persons === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (!this.isOrigin(factionId)) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, {
        reason: 'training_requires_origin_faction',
        faction_id: factionId,
      });
    }
    if (!HomeTrainingService.TRAININGS.includes(trainingId)) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: 'unknown_training' });
    }
    const entry = this._state.persons.entry(personId);
    if (Object.keys(entry).length === 0 || entry.alive !== true) {
      return StateResult.failure(CardErrorCodes.REQUIREMENT_NOT_MET, { reason: 'person_unavailable' });
    }
    const cost = this.moneyCost(trainingId);
    if (cost > 0 && this._state.money < cost) {
      return StateResult.failure(CardErrorCodes.NOT_ENOUGH_MONEY, { required: cost, money: this._state.money });
    }
    const attributeByTraining: Record<string, string> = {
      exercise: 'physique',
      read: 'intelligence',
      meditate: 'immortal_art',
      socialize: 'reputation',
    };
    const attribute = attributeByTraining[trainingId] ?? 'physique';
    const before = this._state.persons.personAttributes(personId);
    const beforeValue = toInt(before[attribute], 0);
    this._state.persons.applyAttribute(personId, attribute, 1);
    const after = this._state.persons.personAttributes(personId);
    if (cost > 0) {
      this._state.player.forceMoney(Math.max(0, this._state.money - cost));
    }
    if (trainingId === HomeTrainingService.TRAIN_MEDITATE && this._exposure !== null) {
      this._exposure.applyFlat(1, 'person_training_meditate', factionId, 'on_commit', 'training');
    }
    const details: Record<string, unknown> = {
      faction_id: factionId,
      training_id: trainingId,
      person_id: personId,
      attribute,
      attribute_before: beforeValue,
      attribute_after: toInt(after[attribute], 0),
      month: this._state.month,
    };
    this._state.advanceRevision();
    this._state.recordEvent('person_training_completed', deepClone(details));
    return StateResult.success(details).withEvent('person_training_completed', details);
  }
}
