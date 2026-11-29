// Source: Myriad_Ruin/src/cards/view/card_view.gd

export interface CardViewDictionary {
  instance_id: string;
  definition_id: string;
  type: string;
  subtype: string;
  tags: string[];
  title_key: string;
  text_key: string;
  display_name: string;
  display_text: string;
  effect_text: string;
  art_key: string;
  zone: string;
  state: string;
  placement_target_id: string;
  affordances: string[];
  action_card_cost: number;
  action_slot_cost: number;
  money_cost: number;
  exposure_hint: number;
  face_up: boolean;
  use_effects: string[];
}

export class CardView {
  instanceId = "";
  definitionId = "";
  type = "";
  subtype = "";
  tags: string[] = [];
  titleKey = "";
  textKey = "";
  displayName = "";
  displayText = "";
  effectText = "";
  artKey = "";
  zone = "";
  state = "";
  placementTargetId = "";
  affordances: string[] = [];
  actionCardCost = 0;
  actionSlotCost = 0;
  moneyCost = 0;
  exposureHint = 0;
  faceUp = true;
  useEffects: string[] = [];

  copyView(): CardView {
    const copy = new CardView();
    copy.instanceId = this.instanceId;
    copy.definitionId = this.definitionId;
    copy.type = this.type;
    copy.subtype = this.subtype;
    copy.tags = [...this.tags];
    copy.titleKey = this.titleKey;
    copy.textKey = this.textKey;
    copy.displayName = this.displayName;
    copy.displayText = this.displayText;
    copy.effectText = this.effectText;
    copy.artKey = this.artKey;
    copy.zone = this.zone;
    copy.state = this.state;
    copy.placementTargetId = this.placementTargetId;
    copy.affordances = [...this.affordances];
    copy.actionCardCost = this.actionCardCost;
    copy.actionSlotCost = this.actionSlotCost;
    copy.moneyCost = this.moneyCost;
    copy.exposureHint = this.exposureHint;
    copy.faceUp = this.faceUp;
    copy.useEffects = [...this.useEffects];
    return copy;
  }

  toDictionary(): CardViewDictionary {
    return {
      instance_id: this.instanceId,
      definition_id: this.definitionId,
      type: this.type,
      subtype: this.subtype,
      tags: [...this.tags],
      title_key: this.titleKey,
      text_key: this.textKey,
      display_name: this.displayName,
      display_text: this.displayText,
      effect_text: this.effectText,
      art_key: this.artKey,
      zone: this.zone,
      state: this.state,
      placement_target_id: this.placementTargetId,
      affordances: [...this.affordances],
      action_card_cost: this.actionCardCost,
      action_slot_cost: this.actionSlotCost,
      money_cost: this.moneyCost,
      exposure_hint: this.exposureHint,
      face_up: this.faceUp,
      use_effects: [...this.useEffects],
    };
  }
}
