// Source: Myriad_Ruin/src/cards/content/card_definition.gd

import { deepClone } from "../gdcompat";
import { CardType } from "./card_context_enum";

export class CardDefinition {
  id = "";
  titleKey = "";
  textKey = "";
  artKey = "";

  type: number = CardType.ACTION;
  subtype = "";
  tags: string[] = [];

  allowedTargetKinds: number[] = [];
  allowedTargetRefs: string[] = [];
  requiredTags: string[] = [];
  slotHint = "";

  actionCardCost = 0;
  actionSlotCost = 0;
  moneyCost = 0;
  exposureOnInsert = 0;
  exposureOnDetonate = 0;
  exposureOnDiscover = 0;
  exposureOnResolve = 0;

  requirements: Record<string, unknown> = {};
  checkSpec: Record<string, unknown> = {};

  effectRefs: string[] = [];
  triggerRefs: string[] = [];

  unique = false;
  perMonthLimit = 0;
  limitScope = "";
  globalLimit = 0;
  handLimitGroup = "";

  acquisitionRules: Record<string, unknown>[] = [];

  faceUp = true;
  revealRule = "";

  typeProfile: Record<string, unknown> = {};
  metadata: Record<string, unknown> = {};
  sourceFile = "";
  sourcePath = "";

  playerEffectText(): string {
    let text = String(this.metadata.effect ?? "");
    if (text.trim().length === 0) {
      text = String(this.typeProfile.effect_text ?? "");
    }
    if (text.trim().length === 0 && this.type === CardType.FACTION_FACE_UP) {
      text = String(this.metadata.forecast ?? "");
    }
    return text;
  }

  copyDefinition(): CardDefinition {
    const copy = new CardDefinition();
    copy.id = this.id;
    copy.titleKey = this.titleKey;
    copy.textKey = this.textKey;
    copy.artKey = this.artKey;
    copy.type = this.type;
    copy.subtype = this.subtype;
    copy.tags = [...this.tags];
    copy.allowedTargetKinds = [...this.allowedTargetKinds];
    copy.allowedTargetRefs = [...this.allowedTargetRefs];
    copy.requiredTags = [...this.requiredTags];
    copy.slotHint = this.slotHint;
    copy.actionCardCost = this.actionCardCost;
    copy.actionSlotCost = this.actionSlotCost;
    copy.moneyCost = this.moneyCost;
    copy.exposureOnInsert = this.exposureOnInsert;
    copy.exposureOnDetonate = this.exposureOnDetonate;
    copy.exposureOnDiscover = this.exposureOnDiscover;
    copy.exposureOnResolve = this.exposureOnResolve;
    copy.requirements = deepClone(this.requirements);
    copy.checkSpec = deepClone(this.checkSpec);
    copy.effectRefs = [...this.effectRefs];
    copy.triggerRefs = [...this.triggerRefs];
    copy.unique = this.unique;
    copy.perMonthLimit = this.perMonthLimit;
    copy.limitScope = this.limitScope;
    copy.globalLimit = this.globalLimit;
    copy.handLimitGroup = this.handLimitGroup;
    copy.acquisitionRules = deepClone(this.acquisitionRules);
    copy.faceUp = this.faceUp;
    copy.revealRule = this.revealRule;
    copy.typeProfile = deepClone(this.typeProfile);
    copy.metadata = deepClone(this.metadata);
    copy.sourceFile = this.sourceFile;
    copy.sourcePath = this.sourcePath;
    return copy;
  }
}
