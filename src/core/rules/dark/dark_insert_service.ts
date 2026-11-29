// Source: Myriad_Ruin/src/cards/rules/dark/dark_insert_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { RuleConfig } from "../../content/rule_config";
import { asDict, deepClone } from "../../gdcompat";
import type { RunState } from "../../state/run_state";
import { type StateEventRecord, StateResult } from "../../state/state_result";
import { ValidationResult } from "../../state/validation_result";
import { CardErrorCodes } from "../error_codes";
import type { ExposureService } from "../exposure_service";
import { FactionDeckService } from "../faction/faction_deck_service";
import type { PlacementService } from "../placement_service";

export class DarkInsertService {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _placementService: PlacementService | null;
  private _factionDeckService: FactionDeckService | null;
  private _exposureService: ExposureService | null;
  private _ruleConfig: RuleConfig;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    placementService: PlacementService | null,
    factionDeckService: FactionDeckService | null,
    exposureService: ExposureService | null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._placementService = placementService;
    this._factionDeckService = factionDeckService;
    this._exposureService = exposureService;
    this._ruleConfig =
      runState?.ruleConfig ?? contentDb?.getRuleConfig() ?? new RuleConfig();
  }

  insertDark(factionId: string, instanceId: string, position: number): StateResult {
    if (
      this._runState === null ||
      this._contentDb === null ||
      this._placementService === null ||
      this._factionDeckService === null ||
      this._exposureService === null
    ) {
      return this._failure(CardErrorCodes.RUN_NOT_STARTED, { faction_id: factionId });
    }
    if (!this._ruleConfig.darkInsertUnlocked(this._runState.month)) {
      return this._failure(CardErrorCodes.DARK_INSERT_TOO_EARLY, {
        required_month: this._ruleConfig.darkCardMinMonth,
        month: this._runState.month,
        faction_id: factionId,
      });
    }
    const validation = this._placementService.validate(
      instanceId,
      `target.faction_deck.${factionId}`,
      position,
    );
    if (!validation.ok) {
      return this._failure(validation.code, validation.details);
    }
    const instance = this._runState.getInstance(instanceId);
    const card = instance !== null ? this._contentDb.getCard(instance.definitionId) : null;
    if (card === null || card.type !== CardType.DARK) {
      return this._failure(CardErrorCodes.CARD_NOT_ALLOWED, {
        reason: "formal_faction_insertion_requires_dark",
        faction_id: factionId,
      });
    }
    const deckState = this._runState.getFactionDeck(factionId);
    if (deckState === null) {
      return this._failure(CardErrorCodes.TARGET_NOT_FOUND, { faction_id: factionId });
    }
    const bandValidation = this.validateInsertBand(factionId, position);
    if (!bandValidation.ok) {
      return this._failure(bandValidation.code, bandValidation.details);
    }
    const band = String(bandValidation.details.band ?? "");
    const insertionEventStart = this._runState.eventLog.size();
    const inserted = this._placementService.commit(
      instanceId,
      `target.faction_deck.${factionId}`,
      position,
      { defer_dark_insert_exposure: true },
    );
    if (!inserted.ok) {
      const failed = StateResult.failure(inserted.code, inserted.details);
      failed.events = deepClone(inserted.events);
      return failed;
    }

    const faceValue = Number(card.typeProfile.pollution_on_detonate ?? 0) | 0;
    const insertPower = deckState.condition.applyPower(
      -faceValue,
      "dark_insert",
      this._runState.month,
    );
    this._appendStateEvents(insertPower, factionId);

    const sanityResult = this._runState.player.applySanity(
      -this._ruleConfig.sanityDarkInsertCost,
      "dark_insert",
    );
    this._appendStateEvents(sanityResult, factionId);
    const erosionResult = this._runState.player.advanceErosion("dark_insert");
    this._runState.noteErosionEvidence();
    this._appendStateEvents(erosionResult, factionId);

    const exposureAmount = this._ruleConfig.darkInsertExposureFixed;
    const exposureView = this._exposureService.apply(
      exposureAmount,
      "dark_insert",
      factionId,
      "insert",
      "dark",
    );
    this._runState.recordEvent("exposure_applied", {
      amount: exposureAmount,
      total: exposureView.total,
      month_delta: exposureView.monthDelta,
      source_id: "dark_insert",
      faction_id: factionId,
      timing: "insert",
    });

    const details = deepClone(inserted.details);
    details.outcome = "inserted";
    details.inserted = true;
    details.band = band;
    details.sanity = this._runState.player.sanity();
    details.erosion = this._runState.player.erosion();
    details.exposure_applied = exposureAmount;
    return StateResult.success(
      details,
      this._runState.eventLog.getEventsFrom(insertionEventStart) as unknown as StateEventRecord[],
    );
  }

  private _appendStateEvents(result: StateResult, factionId: string): void {
    if (this._runState === null) return;
    for (const event of result.events) {
      const payload = deepClone(asDict(event.payload));
      payload.faction_id = factionId;
      this._runState.recordEvent(String(event.kind || "state_event"), payload);
    }
  }

  validateInsertBand(factionId: string, position: number): ValidationResult {
    const base: Record<string, unknown> = { faction_id: factionId, position };
    if (this._runState === null) {
      return ValidationResult.failure(CardErrorCodes.RUN_NOT_STARTED, base);
    }
    const deckState = this._runState.getFactionDeck(factionId);
    if (deckState === null) {
      return ValidationResult.failure(CardErrorCodes.TARGET_NOT_FOUND, base);
    }
    if (deckState.collapsed) {
      return ValidationResult.failure(CardErrorCodes.FACTION_DECK_COLLAPSED, base);
    }
    const band = FactionDeckService.positionBand(position, deckState.queue.length);
    if (band === "invalid") {
      base.queue_size = deckState.queue.length;
      return ValidationResult.failure(CardErrorCodes.INVALID_POSITION, base);
    }
    if (band === "top" && deckState.pollution < this._ruleConfig.darkCardTopInsertPollutionThreshold) {
      base.reason = `top_band_requires_pollution_${this._ruleConfig.darkCardTopInsertPollutionThreshold}`;
      base.pollution = deckState.pollution;
      base.band = band;
      return ValidationResult.failure(CardErrorCodes.CARD_NOT_ALLOWED, base);
    }
    base.band = band;
    return ValidationResult.success(base);
  }

  private _failure(code: string, details: Record<string, unknown>): StateResult {
    return StateResult.failure(code, details);
  }
}
