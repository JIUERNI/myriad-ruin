// Source: Myriad_Ruin/src/cards/runtime/faction_deck_entry.gd

import { toInt } from "../gdcompat";

export class FactionDeckEntry {
  static readonly SOURCE_FACTION = "faction";
  static readonly SOURCE_DARK = "dark";
  static readonly SOURCE_ACTION = "action";

  static readonly STATE_QUEUED = "queued";
  static readonly STATE_FACE_UP = "face_up";
  static readonly STATE_PLAYED = "played";
  static readonly STATE_DESTROYED = "destroyed";

  entryId = "";
  cardId = "";
  deckRole = "legacy";
  instanceId = "";
  source: string = FactionDeckEntry.SOURCE_FACTION;
  insertedBy = "";
  insertedMonth = 0;
  insertedPosition = -1;
  insertedBand = "";
  state: string = FactionDeckEntry.STATE_QUEUED;
  revealed = false;

  toDictionary(): Record<string, unknown> {
    return {
      entry_id: this.entryId,
      card_id: this.cardId,
      deck_role: this.deckRole,
      instance_id: this.instanceId,
      source: this.source,
      inserted_by: this.insertedBy,
      inserted_month: this.insertedMonth,
      inserted_position: this.insertedPosition,
      inserted_band: this.insertedBand,
      state: this.state,
      revealed: this.revealed,
    };
  }

  static fromDictionary(data: Record<string, unknown>): FactionDeckEntry {
    const entry = new FactionDeckEntry();
    entry.entryId = String(data.entry_id ?? "");
    entry.cardId = String(data.card_id ?? "");
    entry.deckRole = String(data.deck_role ?? "legacy");
    entry.instanceId = String(data.instance_id ?? "");
    entry.source = String(data.source ?? FactionDeckEntry.SOURCE_FACTION);
    entry.insertedBy = String(data.inserted_by ?? "");
    entry.insertedMonth = toInt(data.inserted_month, 0);
    entry.insertedPosition = toInt(data.inserted_position, -1);
    entry.insertedBand = String(data.inserted_band ?? "");
    entry.state = String(data.state ?? FactionDeckEntry.STATE_QUEUED);
    entry.revealed = Boolean(data.revealed ?? false);
    return entry;
  }

  copyEntry(): FactionDeckEntry {
    const copy = new FactionDeckEntry();
    copy.entryId = this.entryId;
    copy.cardId = this.cardId;
    copy.deckRole = this.deckRole;
    copy.instanceId = this.instanceId;
    copy.source = this.source;
    copy.insertedBy = this.insertedBy;
    copy.insertedMonth = this.insertedMonth;
    copy.insertedPosition = this.insertedPosition;
    copy.insertedBand = this.insertedBand;
    copy.state = this.state;
    copy.revealed = this.revealed;
    return copy;
  }
}
