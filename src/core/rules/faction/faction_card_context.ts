// Source: Myriad_Ruin/src/cards/rules/faction/faction_card_context.gd

import type { CardDefinition } from "../../content/card_definition";
import type { FactionDeckEntry } from "../../state/faction_deck_entry";
import type { RunState } from "../../state/run_state";

export class FactionCardContext {
  factionId = "";
  entry: FactionDeckEntry | null = null;
  card: CardDefinition | null = null;
  runState: RunState | null = null;
  month = 0;
}
