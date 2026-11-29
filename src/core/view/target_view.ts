// Source: Myriad_Ruin/src/cards/view/target_view.gd

export interface TargetViewDictionary {
  target_id: string;
  kind: string;
  label_key: string;
  owner_id: string;
  sub_id: string;
  available: boolean;
  lock_reason: string;
  capacity: number;
  occupied_by: string[];
  resolution_timing: string;
}

export class TargetView {
  targetId = "";
  kind = "";
  labelKey = "";
  ownerId = "";
  subId = "";
  available = true;
  lockReason = "";
  capacity = 0;
  occupiedBy: string[] = [];
  resolutionTiming = "";

  copyView(): TargetView {
    const copy = new TargetView();
    copy.targetId = this.targetId;
    copy.kind = this.kind;
    copy.labelKey = this.labelKey;
    copy.ownerId = this.ownerId;
    copy.subId = this.subId;
    copy.available = this.available;
    copy.lockReason = this.lockReason;
    copy.capacity = this.capacity;
    copy.occupiedBy = [...this.occupiedBy];
    copy.resolutionTiming = this.resolutionTiming;
    return copy;
  }

  toDictionary(): TargetViewDictionary {
    return {
      target_id: this.targetId,
      kind: this.kind,
      label_key: this.labelKey,
      owner_id: this.ownerId,
      sub_id: this.subId,
      available: this.available,
      lock_reason: this.lockReason,
      capacity: this.capacity,
      occupied_by: [...this.occupiedBy],
      resolution_timing: this.resolutionTiming,
    };
  }
}
