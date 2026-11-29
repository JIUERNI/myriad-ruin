// Source: Myriad_Ruin/src/cards/view/insert_position_view.gd

export interface InsertPositionViewDictionary {
  position: number;
  band: string;
  label_key: string;
  draw_distance: number;
  allowed: boolean;
  lock_reason: string;
}

export class InsertPositionView {
  position = 0;
  band = "";
  labelKey = "";
  drawDistance = 0;
  allowed = true;
  lockReason = "";

  copyView(): InsertPositionView {
    const copy = new InsertPositionView();
    copy.position = this.position;
    copy.band = this.band;
    copy.labelKey = this.labelKey;
    copy.drawDistance = this.drawDistance;
    copy.allowed = this.allowed;
    copy.lockReason = this.lockReason;
    return copy;
  }

  toDictionary(): InsertPositionViewDictionary {
    return {
      position: this.position,
      band: this.band,
      label_key: this.labelKey,
      draw_distance: this.drawDistance,
      allowed: this.allowed,
      lock_reason: this.lockReason,
    };
  }
}
