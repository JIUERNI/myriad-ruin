// Source: Myriad_Ruin/src/cards/view/player/map_view.gd

import { asArray, asDict, deepClone, toInt } from "../../gdcompat";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class MapView extends PlayerView {
  revision = 0;
  month = 0;
  phase = "";
  worldStage = "";
  locations: Record<string, unknown>[] = [];
  factions: Record<string, unknown>[] = [];
  handCount = 0;
  actionBudget = 0;
  resources: Record<string, unknown> = {};
  money = 0;
  exposure: Record<string, unknown> = {};
  attributes: Record<string, unknown> = {};
  sanity = 0;
  sanityMax = 10;
  vision: Record<string, unknown> = {};
  interest: Record<string, unknown> = {};
  monthlyObjective: Record<string, unknown> = {};
  runStarted = false;

  constructor() {
    super(ViewRequest.MAP);
  }

  static fromData(data: Record<string, unknown>): MapView {
    const view = new MapView();
    view.revision = toInt(data.revision, 0);
    view.month = toInt(data.month, 0);
    view.phase = String(data.phase ?? "");
    view.worldStage = String(data.world_stage ?? "");
    for (const item of asArray(data.locations)) {
      view.locations.push(deepClone(asDict(item)));
    }
    for (const item of asArray(data.factions)) {
      view.factions.push(deepClone(asDict(item)));
    }
    view.handCount = toInt(data.hand_count, 0);
    view.actionBudget = toInt(data.action_budget, 0);
    view.resources = deepClone(asDict(data.resources));
    view.runStarted = Object.prototype.hasOwnProperty.call(data, "money");
    view.money = toInt(data.money, 0);
    view.exposure = deepClone(asDict(data.exposure));
    view.attributes = deepClone(asDict(data.attributes));
    view.sanity = toInt(data.sanity, 0);
    view.sanityMax = toInt(data.sanity_max, 10);
    view.vision = deepClone(asDict(data.vision));
    view.interest = deepClone(asDict(data.interest));
    view.monthlyObjective = deepClone(asDict(data.monthly_objective));
    return view;
  }

  override toViewData(): Record<string, unknown> {
    const result: Record<string, unknown> = {
      revision: this.revision,
      month: this.month,
      phase: this.phase,
      world_stage: this.worldStage,
      locations: PlayerView.untyped(this.locations),
      factions: PlayerView.untyped(this.factions),
      hand_count: this.handCount,
      action_budget: this.actionBudget,
      resources: deepClone(this.resources),
      exposure: deepClone(this.exposure),
      attributes: deepClone(this.attributes),
      sanity: this.sanity,
      sanity_max: this.sanityMax,
      vision: deepClone(this.vision),
      interest: deepClone(this.interest),
      monthly_objective: deepClone(this.monthlyObjective),
    };
    if (this.runStarted) {
      result.money = this.money;
    }
    return deepClone(result);
  }

  override toDictionary(): Record<string, unknown> {
    return this.toViewData();
  }
}
