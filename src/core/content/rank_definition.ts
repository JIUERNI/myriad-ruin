// Source: Myriad_Ruin/src/cards/content/rank_definition.gd

import { asDict, deepClone, toInt } from "../gdcompat";

export class RankDefinition {
  static readonly TIER_IDS = ["white", "cyan", "vermilion", "black"] as const;
  static readonly MAX_TIER_INDEX = 3;

  id = "";
  factionId = "";
  tierId = "";
  tierIndex = 0;
  displayName = "";
  requiredBranches = 0;
  upgradeCost: Record<string, unknown> = {};
  permissions: Record<string, unknown> = {};

  constructor(
    id = "",
    factionId = "",
    tierId = "",
    tierIndex = 0,
    displayName = "",
    requiredBranches = 0,
    upgradeCost: Record<string, unknown> = {},
    permissions: Record<string, unknown> = {},
  ) {
    this.id = id;
    this.factionId = factionId;
    this.tierId = tierId;
    this.tierIndex = tierIndex;
    this.displayName = displayName;
    this.requiredBranches = requiredBranches;
    this.upgradeCost = deepClone(upgradeCost);
    this.permissions = deepClone(permissions);
  }

  static fromDictionary(data: Record<string, unknown>): RankDefinition {
    return new RankDefinition(
      String(data.id ?? ""),
      String(data.faction_id ?? ""),
      String(data.tier_id ?? ""),
      toInt(data.tier_index, 0),
      String(data.display_name ?? ""),
      toInt(data.required_branches, 0),
      deepClone(asDict(data.upgrade_cost)),
      deepClone(asDict(data.permissions)),
    );
  }

  copyDefinition(): RankDefinition {
    return new RankDefinition(
      this.id,
      this.factionId,
      this.tierId,
      this.tierIndex,
      this.displayName,
      this.requiredBranches,
      this.upgradeCost,
      this.permissions,
    );
  }
}
