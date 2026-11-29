// Source: Myriad_Ruin/src/cards/view/faction_deck_view.gd

import { InsertPositionView, type InsertPositionViewDictionary } from "./insert_position_view";

export interface FactionDeckViewDictionary {
  faction_id: string;
  face_up_card_id: string;
  face_up_display_name: string;
  face_up_display_text: string;
  face_up_effect_text: string;
  face_up_type: string;
  face_up_subtype: string;
  face_up_tags: string[];
  remaining_count: number;
  played_count: number;
  pending_dark_count: number;
  insert_positions: InsertPositionViewDictionary[];
  power: number;
  pollution: number;
  alert: number;
  stance: string;
}

export class FactionDeckView {
  factionId = "";
  faceUpCardId = "";
  faceUpDisplayName = "";
  faceUpDisplayText = "";
  faceUpEffectText = "";
  faceUpType = "";
  faceUpSubtype = "";
  faceUpTags: string[] = [];
  remainingCount = 0;
  playedCount = 0;
  pendingDarkCount = 0;
  insertPositions: InsertPositionView[] = [];
  power = 50;
  pollution = 0;
  alert = 0;
  stance = "";

  copyView(): FactionDeckView {
    const copy = new FactionDeckView();
    copy.factionId = this.factionId;
    copy.faceUpCardId = this.faceUpCardId;
    copy.faceUpDisplayName = this.faceUpDisplayName;
    copy.faceUpDisplayText = this.faceUpDisplayText;
    copy.faceUpEffectText = this.faceUpEffectText;
    copy.faceUpType = this.faceUpType;
    copy.faceUpSubtype = this.faceUpSubtype;
    copy.faceUpTags = [...this.faceUpTags];
    copy.remainingCount = this.remainingCount;
    copy.playedCount = this.playedCount;
    copy.pendingDarkCount = this.pendingDarkCount;
    for (const position of this.insertPositions) {
      copy.insertPositions.push(position.copyView());
    }
    copy.power = this.power;
    copy.pollution = this.pollution;
    copy.alert = this.alert;
    copy.stance = this.stance;
    return copy;
  }

  toDictionary(): FactionDeckViewDictionary {
    const positions = this.insertPositions.map((position) => position.toDictionary());
    return {
      faction_id: this.factionId,
      face_up_card_id: this.faceUpCardId,
      face_up_display_name: this.faceUpDisplayName,
      face_up_display_text: this.faceUpDisplayText,
      face_up_effect_text: this.faceUpEffectText,
      face_up_type: this.faceUpType,
      face_up_subtype: this.faceUpSubtype,
      face_up_tags: [...this.faceUpTags],
      remaining_count: this.remainingCount,
      played_count: this.playedCount,
      pending_dark_count: this.pendingDarkCount,
      insert_positions: positions,
      power: this.power,
      pollution: this.pollution,
      alert: this.alert,
      stance: this.stance,
    };
  }
}
