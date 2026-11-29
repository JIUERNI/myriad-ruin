// Source: Myriad_Ruin/src/cards/view/player/month_view.gd

import { asArray, asDict, deepClone, isPlainObject, toInt } from "../../gdcompat";
import { EndingView } from "./ending_view";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class MonthView extends PlayerView {
  month = 0;
  phase = "";
  canEnd = false;
  eventPending = false;
  events: Record<string, unknown>[] = [];
  faceUpInterventions: Record<string, unknown>[] = [];
  report: Record<string, unknown> = {};
  summary: Record<string, unknown> = {};
  ending = "";
  endingView: EndingView | null = null;
  worldWill: Record<string, unknown> = { active: false, deadline_month: 0 };
  runEnded = false;
  interest: Record<string, unknown> = {};
  evidence: Record<string, unknown> = {};

  constructor() {
    super(ViewRequest.MONTH);
  }

  static fromData(data: Record<string, unknown>): MonthView {
    const view = new MonthView();
    view.month = toInt(data.month, 0);
    view.phase = String(data.phase ?? "");
    view.canEnd = Boolean(data.can_end ?? false);
    view.eventPending = Boolean(data.event_pending ?? false);
    for (const item of asArray(data.events)) {
      view.events.push(deepClone(asDict(item)));
    }
    for (const item of asArray(data.face_up_interventions)) {
      view.faceUpInterventions.push(deepClone(asDict(item)));
    }
    view.report = deepClone(asDict(data.report));
    view.summary = deepClone(asDict(data.summary));
    view.ending = String(data.ending ?? "");
    const endingData = data.ending_view;
    if (isPlainObject(endingData) && Object.keys(endingData).length > 0) {
      view.endingView = EndingView.fromData(endingData);
    }
    const worldWillRaw = data.world_will;
    view.worldWill = isPlainObject(worldWillRaw)
      ? deepClone(worldWillRaw)
      : { active: false, deadline_month: 0 };
    view.runEnded = Boolean(data.run_ended ?? false);
    view.interest = deepClone(asDict(data.interest));
    view.evidence = deepClone(asDict(data.evidence));
    return view;
  }

  override toViewData(): Record<string, unknown> {
    return deepClone({
      month: this.month,
      phase: this.phase,
      can_end: this.canEnd,
      event_pending: this.eventPending,
      events: PlayerView.untyped(this.events),
      face_up_interventions: PlayerView.untyped(this.faceUpInterventions),
      report: deepClone(this.report),
      summary: deepClone(this.summary),
      ending: this.ending,
      ending_view: this.endingView !== null ? this.endingView.toViewData() : {},
      world_will: deepClone(this.worldWill),
      run_ended: this.runEnded,
      interest: deepClone(this.interest),
      evidence: deepClone(this.evidence),
    });
  }

  override toDictionary(): Record<string, unknown> {
    return this.toViewData();
  }
}
