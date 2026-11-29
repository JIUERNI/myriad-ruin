// Source: Myriad_Ruin/src/cards/view/player/lineage_catalog_view.gd

import { LineageDefinition } from "../../content/lineage_definition";
import { LineageCatalogEntry, type LineageCatalogEntryDictionary } from "./lineage_catalog_entry";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class LineageCatalogView extends PlayerView {
  entries: LineageCatalogEntry[] = [];

  constructor() {
    super(ViewRequest.LINEAGES);
  }

  override toViewData(): Record<string, never> {
    return {};
  }

  override toDictionary(): { entries: LineageCatalogEntryDictionary[] } {
    const result: LineageCatalogEntryDictionary[] = [];
    for (const entry of this.entries) {
      result.push(entry.toDictionary());
    }
    return { entries: result };
  }

  static fromDefinitions(definitions: readonly (LineageDefinition | null)[]): LineageCatalogView {
    const view = new LineageCatalogView();
    for (const raw of definitions) {
      view.entries.push(LineageCatalogEntry.fromDefinition(raw));
    }
    return view;
  }
}
