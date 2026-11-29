// Source: Myriad_Ruin/src/cards/view/faction_deck_insert_query.gd

import { CardErrorCodes } from "../rules/error_codes";
import { FactionDeckService } from "../rules/faction/faction_deck_service";
import type { RunState } from "../state/run_state";
import { InsertPositionView } from "./insert_position_view";

export class FactionDeckInsertQuery {
  static positions(
    runState: RunState | null,
    factionDeckService: FactionDeckService | null,
    factionId: string,
    instanceId = "",
  ): InsertPositionView[] {
    const result: InsertPositionView[] = [];
    if (runState === null) {
      return result;
    }
    const state = runState.getFactionDeck(factionId);
    if (state === null) {
      return result;
    }
    const size = state.queue.length;
    for (let position = 0; position <= size; position++) {
      const view = new InsertPositionView();
      view.position = position;
      view.band = FactionDeckService.positionBand(position, size);
      view.labelKey = `faction_deck.insert.${view.band}`;
      view.drawDistance = position + 1;
      if (view.band === "invalid") {
        view.allowed = false;
        view.lockReason = CardErrorCodes.INVALID_POSITION;
      } else if (state.collapsed) {
        view.allowed = false;
        view.lockReason = CardErrorCodes.FACTION_DECK_COLLAPSED;
      } else if (instanceId.length === 0 || factionDeckService === null) {
        view.allowed = true;
      } else {
        const validation = factionDeckService.validateInsert(factionId, instanceId, position);
        view.allowed = validation.ok;
        view.lockReason = validation.ok ? "" : validation.code;
      }
      result.push(view);
    }
    return result;
  }
}
