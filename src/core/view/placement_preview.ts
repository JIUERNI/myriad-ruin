// Source: Myriad_Ruin/src/cards/view/placement_preview.gd

import { deepClone } from "../gdcompat";

export interface PlacementPreviewDictionary {
  ok: boolean;
  code: string;
  message_key: string;
  target_id: string;
  action_card_cost: number;
  action_slot_cost: number;
  money_cost: number;
  exposure_delta: number;
  warnings: string[];
  predicted_effects: Record<string, unknown>[];
  blocking: boolean;
  details: Record<string, unknown>;
}

export class PlacementPreview {
  ok = false;
  code = "";
  messageKey = "";
  targetId = "";
  actionCardCost = 0;
  actionSlotCost = 0;
  moneyCost = 0;
  exposureDelta = 0;
  warnings: string[] = [];
  predictedEffects: Record<string, unknown>[] = [];
  blocking = false;
  details: Record<string, unknown> = {};

  static failure(code: string, targetId = ""): PlacementPreview {
    const preview = new PlacementPreview();
    preview.ok = false;
    preview.code = code;
    preview.messageKey = `error.${code.toLowerCase()}`;
    preview.targetId = targetId;
    preview.blocking = true;
    preview.warnings.push(preview.messageKey);
    return preview;
  }

  toDictionary(): PlacementPreviewDictionary {
    return {
      ok: this.ok,
      code: this.code,
      message_key: this.messageKey,
      target_id: this.targetId,
      action_card_cost: this.actionCardCost,
      action_slot_cost: this.actionSlotCost,
      money_cost: this.moneyCost,
      exposure_delta: this.exposureDelta,
      warnings: [...this.warnings],
      predicted_effects: deepClone(this.predictedEffects),
      blocking: this.blocking,
      details: deepClone(this.details),
    };
  }
}
