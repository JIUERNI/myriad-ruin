// Source: Myriad_Ruin/src/cards/content/rank_branch_definition.gd

import { asDict, deepClone } from "../gdcompat";

export class RankBranchDefinition {
  static readonly COMPLETION_AUTO = "auto";
  static readonly COMPLETION_CLAIM = "claim";

  id = "";
  factionId = "";
  tierId = "";
  kind = "entry";
  displayName = "";
  description = "";
  condition: Record<string, unknown> = {};
  completion = RankBranchDefinition.COMPLETION_AUTO;
  rewards: Record<string, unknown> = {};

  constructor(
    id = "",
    factionId = "",
    tierId = "",
    kind = "entry",
    displayName = "",
    description = "",
    condition: Record<string, unknown> = {},
    completion: string = RankBranchDefinition.COMPLETION_AUTO,
    rewards: Record<string, unknown> = {},
  ) {
    this.id = id;
    this.factionId = factionId;
    this.tierId = tierId;
    this.kind = kind;
    this.displayName = displayName;
    this.description = description;
    this.condition = deepClone(condition);
    this.completion = completion;
    this.rewards = deepClone(rewards);
  }

  static fromDictionary(data: Record<string, unknown>): RankBranchDefinition {
    return new RankBranchDefinition(
      String(data.id ?? ""),
      String(data.faction_id ?? ""),
      String(data.tier_id ?? ""),
      String(data.kind ?? "entry"),
      String(data.display_name ?? ""),
      String(data.description ?? ""),
      asDict(data.condition),
      String(data.completion ?? RankBranchDefinition.COMPLETION_AUTO),
      asDict(data.rewards),
    );
  }

  copyDefinition(): RankBranchDefinition {
    return new RankBranchDefinition(
      this.id,
      this.factionId,
      this.tierId,
      this.kind,
      this.displayName,
      this.description,
      this.condition,
      this.completion,
      this.rewards,
    );
  }
}
