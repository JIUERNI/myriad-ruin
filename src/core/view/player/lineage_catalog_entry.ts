// Source: Myriad_Ruin/src/cards/view/player/lineage_catalog_entry.gd

import { LineageDefinition } from "../../content/lineage_definition";
import { deepClone } from "../../gdcompat";

export interface LineageCatalogEntryDictionary {
  lineage_id: string;
  display_name: string;
  attributes: Record<string, unknown>;
  opening_text: string;
  trait_text: string;
  drawback_text: string;
}

export class LineageCatalogEntry {
  lineageId = "";
  displayName = "";
  attributes: Record<string, unknown> = {};
  openingText = "";
  traitText = "";
  drawbackText = "";

  static fromDefinition(definition: LineageDefinition | null): LineageCatalogEntry {
    const entry = new LineageCatalogEntry();
    if (definition === null) {
      return entry;
    }
    entry.lineageId = definition.id;
    entry.displayName = definition.displayName;
    entry.attributes = deepClone(definition.attributes);
    entry.openingText = definition.openingText;
    entry.traitText = definition.traitText;
    entry.drawbackText = definition.drawbackText;
    return entry;
  }

  toDictionary(): LineageCatalogEntryDictionary {
    return {
      lineage_id: this.lineageId,
      display_name: this.displayName,
      attributes: deepClone(this.attributes),
      opening_text: this.openingText,
      trait_text: this.traitText,
      drawback_text: this.drawbackText,
    };
  }
}
