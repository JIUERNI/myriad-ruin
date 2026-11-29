// Source: Myriad_Ruin/src/cards/view/player/event_log_view.gd

import { asDict, deepClone } from "../../gdcompat";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class EventLogView extends PlayerView {
  events: Record<string, unknown>[] = [];

  constructor() {
    super(ViewRequest.EVENT_LOG);
  }

  static fromData(data: readonly unknown[]): EventLogView {
    const view = new EventLogView();
    for (const item of data) {
      view.events.push(deepClone(asDict(item)));
    }
    return view;
  }

  override toViewData(): unknown[] {
    return PlayerView.untyped(this.events);
  }
}
