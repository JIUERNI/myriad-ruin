// Source: Myriad_Ruin/src/cards/view/faction_deck_query.gd

import type { ContentDB } from "../content/content_db";
import { ContentUtils } from "../content/content_utils";
import { FactionDeckService } from "../rules/faction/faction_deck_service";
import type { FactionDeckEntry } from "../state/faction_deck_entry";
import type { RunState } from "../state/run_state";
import { FactionDeckInsertQuery } from "./faction_deck_insert_query";
import { FactionDeckView } from "./faction_deck_view";

export class FactionDeckQuery {
  private _contentDb: ContentDB | null;
  private _runState: RunState | null;
  private _factionDeckService: FactionDeckService | null;

  constructor(
    contentDb: ContentDB | null,
    runState: RunState | null,
    factionDeckService: FactionDeckService | null = null,
  ) {
    this._contentDb = contentDb;
    this._runState = runState;
    this._factionDeckService = factionDeckService;
  }

  view(factionId: string): FactionDeckView {
    const result = new FactionDeckView();
    result.factionId = factionId;
    if (this._runState === null) {
      return result;
    }
    const state = this._runState.getFactionDeck(factionId);
    if (state === null) {
      return result;
    }
    result.remainingCount = state.queue.length;
    result.playedCount = state.played.length;
    result.pendingDarkCount = FactionDeckService.countPendingDark(state.queue);
    result.insertPositions = FactionDeckInsertQuery.positions(
      this._runState,
      this._factionDeckService,
      factionId,
      "",
    );
    result.power = state.power;
    result.pollution = state.pollution;
    result.alert = state.alert;
    result.stance = state.stance;
    FactionDeckQuery.populateFaceUpView(result, state.faceUp, this._contentDb);
    return result;
  }

  static populateFaceUpView(
    targetView: FactionDeckView | null,
    entry: FactionDeckEntry | null,
    contentDb: ContentDB | null,
  ): void {
    if (targetView === null || entry === null) {
      return;
    }
    targetView.faceUpCardId = entry.cardId;
    const card = contentDb !== null ? contentDb.getCard(entry.cardId) : null;
    if (card === null) {
      return;
    }
    targetView.faceUpDisplayName = String(card.metadata.display_name ?? card.id);
    targetView.faceUpDisplayText = String(card.metadata.display_text ?? "");
    targetView.faceUpEffectText = card.playerEffectText();
    targetView.faceUpType = ContentUtils.cardTypeToString(card.type);
    targetView.faceUpSubtype = card.subtype;
    targetView.faceUpTags = [...card.tags];
  }
}
