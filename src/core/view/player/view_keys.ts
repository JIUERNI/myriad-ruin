// Source: Myriad_Ruin/src/cards/view/player/view_keys.gd

export class ViewKeys {
  static readonly MAP: readonly string[] = [
    "revision",
    "month",
    "phase",
    "locations",
    "factions",
    "hand_count",
    "action_budget",
    "resources",
    "exposure",
    "attributes",
  ];
  static readonly MAP_STARTED_EXTRA: readonly string[] = ["money"];
  static readonly LOCATION: readonly string[] = [
    "location_id",
    "label_key",
    "unlocked",
    "slots",
  ];
  static readonly FACTION: readonly string[] = [
    "unlocked",
    "faction_id",
    "collapsed",
    "power",
    "pollution",
    "alert",
    "stance",
    "face_up",
    "preview",
    "insert_bands",
  ];
  static readonly FACTION_LOCKED: readonly string[] = ["unlocked"];
  static readonly MONTH: readonly string[] = [
    "month",
    "phase",
    "can_end",
    "event_pending",
    "events",
    "face_up_interventions",
    "report",
    "interest",
  ];
  static readonly SLOT: readonly string[] = [
    "target_id",
    "slot_index",
    "label_key",
    "available",
    "lock_reason",
    "occupied_by",
    "resolution_timing",
    "check_text",
    "reward_text",
  ];
  static readonly LINEAGE: readonly string[] = [
    "lineage_id",
    "display_name",
    "attributes",
    "opening_text",
    "trait_text",
    "drawback_text",
  ];
  static readonly RULES: readonly string[] = [
    "exposure_danger_threshold",
    "pollution_collapse_threshold",
    "dark_card_top_insert_pollution_threshold",
    "action_budget_per_month",
  ];

  static missing(expected: readonly string[], actual: Record<string, unknown>): string[] {
    const result: string[] = [];
    for (const key of expected) {
      const keyStr = String(key);
      if (!Object.prototype.hasOwnProperty.call(actual, keyStr)) {
        result.push(keyStr);
      }
    }
    return result;
  }

  static unexpected(expected: readonly string[], actual: Record<string, unknown>): string[] {
    const result: string[] = [];
    for (const key of Object.keys(actual)) {
      const keyStr = String(key);
      if (!expected.includes(keyStr)) {
        result.push(keyStr);
      }
    }
    return result;
  }
}
