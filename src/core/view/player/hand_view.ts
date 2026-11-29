// Source: Myriad_Ruin/src/cards/view/player/hand_view.gd

import { asDict, deepClone } from "../../gdcompat";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class HandView extends PlayerView {
  cards: Record<string, unknown>[] = [];

  constructor() {
    super(ViewRequest.HAND);
  }

  static fromData(data: readonly unknown[]): HandView {
    const view = new HandView();
    for (const item of data) {
      view.cards.push(deepClone(asDict(item)));
    }
    return view;
  }

  override toViewData(): unknown[] {
    return PlayerView.untyped(this.cards);
  }
}
