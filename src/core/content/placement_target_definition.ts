// Source: Myriad_Ruin/src/cards/content/placement_target_definition.gd

import { deepClone } from "../gdcompat";
import { ResolutionTiming, TargetKind } from "./card_context_enum";

export class PlacementTargetDefinition {
  static readonly CAPACITY_UNLIMITED = 0;

  id = "";
  kind: number = TargetKind.SLOT;
  labelKey = "";
  ownerId = "";
  subId = "";

  capacity = 1;
  acceptsCardTypes: number[] = [];
  acceptsTags: string[] = [];
  acceptsCardIds: string[] = [];

  requirements: Record<string, unknown> = {};
  costPolicy: Record<string, unknown> = {};
  checkSpec: Record<string, unknown> = {};
  effectRefs: string[] = [];
  resolutionTiming: number = ResolutionTiming.ON_RESOLVE;
  visible = true;

  sourceFile = "";
  sourcePath = "";

  isUnlimitedCapacity(): boolean {
    return this.capacity === PlacementTargetDefinition.CAPACITY_UNLIMITED;
  }

  copyDefinition(): PlacementTargetDefinition {
    const copy = new PlacementTargetDefinition();
    copy.id = this.id;
    copy.kind = this.kind;
    copy.labelKey = this.labelKey;
    copy.ownerId = this.ownerId;
    copy.subId = this.subId;
    copy.capacity = this.capacity;
    copy.acceptsCardTypes = [...this.acceptsCardTypes];
    copy.acceptsTags = [...this.acceptsTags];
    copy.acceptsCardIds = [...this.acceptsCardIds];
    copy.requirements = deepClone(this.requirements);
    copy.costPolicy = deepClone(this.costPolicy);
    copy.checkSpec = deepClone(this.checkSpec);
    copy.effectRefs = [...this.effectRefs];
    copy.resolutionTiming = this.resolutionTiming;
    copy.visible = this.visible;
    copy.sourceFile = this.sourceFile;
    copy.sourcePath = this.sourcePath;
    return copy;
  }
}
