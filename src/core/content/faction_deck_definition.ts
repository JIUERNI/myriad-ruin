// Source: Myriad_Ruin/src/cards/content/faction_deck_definition.gd

import { deepClone } from "../gdcompat";

export class FactionDeckDefinition {
  factionId = "";
  schemaVersion = 1;

  cardPool: Record<string, number> = {};
  orderedCardIds: string[] = [];

  initialEntries: Record<string, unknown>[] = [];
  initialComposition: Record<string, unknown> = {};
  upgradeSpecialPool: string[] = [];

  drawPerMonth = 1;
  refillOnEmpty = true;

  sourceFile = "";
  sourcePath = "";

  copyDefinition(): FactionDeckDefinition {
    const copy = new FactionDeckDefinition();
    copy.factionId = this.factionId;
    copy.schemaVersion = this.schemaVersion;
    copy.cardPool = deepClone(this.cardPool);
    copy.orderedCardIds = [...this.orderedCardIds];
    copy.initialEntries = deepClone(this.initialEntries);
    copy.initialComposition = deepClone(this.initialComposition);
    copy.upgradeSpecialPool = [...this.upgradeSpecialPool];
    copy.drawPerMonth = this.drawPerMonth;
    copy.refillOnEmpty = this.refillOnEmpty;
    copy.sourceFile = this.sourceFile;
    copy.sourcePath = this.sourcePath;
    return copy;
  }
}
