// Source: Myriad_Ruin/src/cards/view/placement_query.gd

import { TargetKind } from "../content/card_context_enum";
import type { ContentDB } from "../content/content_db";
import { ContentUtils } from "../content/content_utils";
import { deepClone, toInt } from "../gdcompat";
import { CardErrorCodes } from "../rules/error_codes";
import type { PlacementService } from "../rules/placement_service";
import type { RunState } from "../state/run_state";
import { PlacementPreview } from "./placement_preview";
import { TargetView } from "./target_view";

export class PlacementQuery {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _placementService: PlacementService | null;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    placementService: PlacementService | null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._placementService = placementService;
  }

  targetsFor(instanceId: string): TargetView[] {
    const result: TargetView[] = [];
    if (this._contentDb === null || this._runState === null || this._placementService === null) {
      return result;
    }
    for (const definition of this._contentDb.getTargets()) {
      const validation = this._placementService.validate(instanceId, definition.id);
      const view = new TargetView();
      view.targetId = definition.id;
      view.kind = ContentUtils.targetKindToString(definition.kind);
      view.labelKey = definition.labelKey;
      view.ownerId = definition.ownerId;
      view.subId = definition.subId;
      view.capacity = definition.capacity;
      view.resolutionTiming = ContentUtils.resolutionTimingToString(definition.resolutionTiming);
      view.available = validation.ok;
      view.lockReason = validation.ok ? "" : validation.code;
      const state = this._runState.getTargetState(definition.id);
      if (state !== null && definition.kind !== TargetKind.FACTION_DECK) {
        view.occupiedBy.push(...state.occupiedBy);
      }
      result.push(view);
    }
    return result;
  }

  preview(instanceId: string, targetId: string, position = 0): PlacementPreview {
    if (this._placementService === null) {
      return PlacementPreview.failure(CardErrorCodes.RUN_NOT_STARTED, targetId);
    }
    const validation = this._placementService.validate(instanceId, targetId, position);
    const result = new PlacementPreview();
    result.targetId = targetId;
    result.ok = validation.ok;
    result.code = validation.code;
    result.messageKey = validation.messageKey;
    result.blocking = validation.blocking;
    result.details = deepClone(validation.details);
    if (validation.ok) {
      result.actionCardCost = toInt(validation.details.action_card_cost, 0);
      result.actionSlotCost = toInt(validation.details.action_slot_cost, 0);
      result.moneyCost = toInt(validation.details.money_cost, 0);
      result.exposureDelta = toInt(validation.details.exposure_delta, 0);
      result.warnings = [];
    } else {
      result.warnings.push(validation.messageKey);
    }
    return result;
  }
}
