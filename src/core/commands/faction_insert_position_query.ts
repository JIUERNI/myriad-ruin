// Source: Myriad_Ruin/src/core/command/faction_insert_position_query.gd

import { CardType } from "../content/card_context_enum";
import type { ContentDB } from "../content/content_db";
import type { DarkCardRulesService } from "../rules/faction/dark_card_rules_service";
import type { FactionDeckService } from "../rules/faction/faction_deck_service";
import type { PlacementService } from "../rules/placement_service";
import type { RunState } from "../state/run_state";
import { FactionDeckInsertQuery } from "../view/faction_deck_insert_query";
import type { InsertPositionView } from "../view/insert_position_view";

export class FactionInsertPositionQuery {
  state: RunState | null = null;
  content: ContentDB | null = null;
  placement: PlacementService | null = null;
  factionDeck: FactionDeckService | null = null;
  dark: DarkCardRulesService | null = null;

  constructor(
    state: RunState | null,
    content: ContentDB | null,
    placement: PlacementService | null,
    factionDeck: FactionDeckService | null,
    dark: DarkCardRulesService | null,
  ) {
    this.state = state;
    this.content = content;
    this.placement = placement;
    this.factionDeck = factionDeck;
    this.dark = dark;
  }

  positions(factionId: string, instanceId = ""): InsertPositionView[] {
    if (this.factionDeck === null) {
      return [];
    }
    const result = FactionDeckInsertQuery.positions(
      this.state,
      this.factionDeck,
      factionId,
      instanceId,
    );
    if (instanceId.length === 0 || this.placement === null) {
      return result;
    }
    const targetId = `target.faction_deck.${factionId}`;
    for (const positionView of result) {
      const validation = this.placement.validate(instanceId, targetId, positionView.position);
      positionView.allowed = validation.ok;
      positionView.lockReason = validation.ok ? "" : validation.code;
      const instance = this.state !== null ? this.state.getInstance(instanceId) : null;
      const card =
        instance !== null && this.content !== null
          ? this.content.getCard(instance.definitionId)
          : null;
      if (
        positionView.allowed &&
        card !== null &&
        card.type === CardType.DARK &&
        this.dark !== null
      ) {
        const bandValidation = this.dark.validateInsertBand(factionId, positionView.position);
        positionView.allowed = bandValidation.ok;
        positionView.lockReason = bandValidation.ok ? "" : bandValidation.code;
      }
    }
    return result;
  }
}
