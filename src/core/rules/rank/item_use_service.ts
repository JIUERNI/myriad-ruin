// Source: Myriad_Ruin/src/cards/rules/rank/item_use_service.gd

import { CardType } from "../../content/card_context_enum";
import type { ContentDB } from "../../content/content_db";
import { asArray } from "../../gdcompat";
import { CardInstance } from "../../state/card_instance";
import type { RunState } from "../../state/run_state";
import { StateResult } from "../../state/state_result";
import { CardErrorCodes } from "../error_codes";

export class ItemUseService {
  private _state: RunState | null;
  private _content: ContentDB | null;

  constructor(state: RunState | null, content: ContentDB | null = null) {
    this._state = state;
    this._content = content;
  }

  useEffects(instanceId: string): string[] {
    const result: string[] = [];
    if (
      this._state === null ||
      this._content === null ||
      !this._state.isInHand(instanceId)
    ) {
      return result;
    }
    const instance = this._state.getInstance(instanceId);
    const definition = instance !== null ? this._content.getCard(instance.definitionId) : null;
    if (definition === null || definition.type !== CardType.ITEM) {
      return result;
    }
    for (const rawEffect of asArray(definition.typeProfile.use_effects)) {
      result.push(String(rawEffect));
    }
    return result;
  }

  consume(instanceId: string): StateResult {
    if (this._state === null) {
      return StateResult.failure(CardErrorCodes.RUN_NOT_STARTED);
    }
    if (!this._state.isInHand(instanceId)) {
      return StateResult.failure(CardErrorCodes.HAND_CARD_NOT_FOUND, {
        instance_id: instanceId,
      });
    }
    this._state.removeFromHand(instanceId);
    if (this._state.items) {
      this._state.items.remove(instanceId);
    }
    const instance = this._state.getInstance(instanceId);
    if (instance !== null) {
      instance.state = CardInstance.STATE_DESTROYED;
      instance.zone = CardInstance.ZONE_DESTROYED;
      instance.placementTargetId = "";
    }
    this._state.advanceRevision();
    this._state.recordEvent("item_used", {
      instance_id: instanceId,
      month: this._state.month,
    });
    return StateResult.success({ instance_id: instanceId });
  }
}
