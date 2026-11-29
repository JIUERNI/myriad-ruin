// Source: Myriad_Ruin/src/cards/view/player/view_request.gd

export class ViewRequest {
  static readonly MAP = "map_view";
  static readonly LOCATION = "location_view";
  static readonly FACTION = "faction_view";
  static readonly MONTH = "month_view";
  static readonly HAND = "hand_view";
  static readonly EVENT_LOG = "event_log_view";

  static readonly RULES = "rules_view";
  static readonly LINEAGES = "lineage_catalog";

  static readonly ALL: readonly string[] = [
    ViewRequest.MAP,
    ViewRequest.LOCATION,
    ViewRequest.FACTION,
    ViewRequest.MONTH,
    ViewRequest.HAND,
    ViewRequest.EVENT_LOG,
  ];

  static readonly TYPED_ONLY: readonly string[] = [ViewRequest.RULES, ViewRequest.LINEAGES];

  kind: string;
  factionId: string;
  locationId: string;
  month: number;

  constructor(kind = "", factionId = "", locationId = "", month = 0) {
    this.kind = kind;
    this.factionId = factionId;
    this.locationId = locationId;
    this.month = month;
  }

  static isKnown(viewKind: string): boolean {
    return ViewRequest.ALL.includes(viewKind) || ViewRequest.TYPED_ONLY.includes(viewKind);
  }
}
