// Source: Myriad_Ruin/src/cards/rules/faction/dark_card_rules_service.gd

import type { ContentDB } from "../../content/content_db";
import type { RunState } from "../../state/run_state";
import type { StateResult } from "../../state/state_result";
import type { ValidationResult } from "../../state/validation_result";
import { DarkDetonationService } from "../dark/dark_detonation_service";
import { DarkInsertService } from "../dark/dark_insert_service";
import type { ExposureService } from "../exposure_service";
import type { PlacementService } from "../placement_service";
import type { FactionDeckService } from "./faction_deck_service";

export class DarkCardRulesService {
  private _insertService: DarkInsertService;
  private _detonationService: DarkDetonationService;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    placementService: PlacementService | null,
    factionDeckService: FactionDeckService | null,
    exposureService: ExposureService | null,
  ) {
    this._insertService = new DarkInsertService(
      contentDb,
      runState,
      placementService,
      factionDeckService,
      exposureService,
    );
    this._detonationService = new DarkDetonationService(
      contentDb,
      runState,
      placementService,
      factionDeckService,
      exposureService,
    );
  }

  insertDark(factionId: string, instanceId: string, position: number): StateResult {
    return this._insertService.insertDark(factionId, instanceId, position);
  }

  validateInsertBand(factionId: string, position: number): ValidationResult {
    return this._insertService.validateInsertBand(factionId, position);
  }

  resolvePendingDetonations(advanceRevision = true): Record<string, unknown> {
    return this._detonationService.resolvePendingDetonations(advanceRevision);
  }
}
