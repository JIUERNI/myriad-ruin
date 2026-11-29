// Source: Myriad_Ruin/src/cards/content/lineage_definition.gd

import { deepClone } from "../gdcompat";

export class LineageDefinition {
  id = "";
  displayName = "";
  attributes: Record<string, unknown> = {};
  openingDarkCard = false;
  initialUnlockedFaction = "";
  initialStance: Record<string, unknown> = {};
  openingText = "";
  traitText = "";
  drawbackText = "";
  sourceFile = "";

  copyDefinition(): LineageDefinition {
    const copy = new LineageDefinition();
    copy.id = this.id;
    copy.displayName = this.displayName;
    copy.attributes = deepClone(this.attributes);
    copy.openingDarkCard = this.openingDarkCard;
    copy.initialUnlockedFaction = this.initialUnlockedFaction;
    copy.initialStance = deepClone(this.initialStance);
    copy.openingText = this.openingText;
    copy.traitText = this.traitText;
    copy.drawbackText = this.drawbackText;
    copy.sourceFile = this.sourceFile;
    return copy;
  }
}
