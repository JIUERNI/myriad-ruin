// Source: Myriad_Ruin/src/cards/view/player/location_view.gd

import { asArray, asDict, deepClone } from "../../gdcompat";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class LocationView extends PlayerView {
  locationId = "";
  labelKey = "";
  unlocked = false;
  slots: Record<string, unknown>[] = [];

  constructor() {
    super(ViewRequest.LOCATION);
  }

  static fromData(data: Record<string, unknown>): LocationView {
    const view = new LocationView();
    view.locationId = String(data.location_id ?? "");
    view.labelKey = String(data.label_key ?? "");
    view.unlocked = Boolean(data.unlocked ?? false);
    for (const item of asArray(data.slots)) {
      view.slots.push(deepClone(asDict(item)));
    }
    return view;
  }

  override toViewData(): Record<string, unknown> {
    return deepClone({
      location_id: this.locationId,
      label_key: this.labelKey,
      unlocked: this.unlocked,
      slots: PlayerView.untyped(this.slots),
    });
  }

  override toDictionary(): Record<string, unknown> {
    return this.toViewData();
  }
}
