// Source: Myriad_Ruin/src/cards/content/registries/content_registries.gd

import { AttributeSet } from "../state/attribute_set";

export class ContentRegistries {
  static readonly FACTION_IDS: readonly string[] = ["yiti", "jiulv", "data_sanctum", "nantianmen"];
  static readonly CARD_TYPES: readonly string[] = [
    "action",
    "person",
    "dark",
    "faction_face_up",
    "contact",
    "empty",
    "item",
  ];
  static readonly TARGET_KINDS: readonly string[] = [
    "slot",
    "faction_intel",
    "faction_personnel",
    "faction_deck",
    "deck",
  ];
  static readonly RESOLUTION_TIMINGS: readonly string[] = [
    "on_commit",
    "on_resolve",
    "on_draw",
    "delayed",
    "none",
  ];
  static readonly EFFECT_TYPES: readonly string[] = [
    "money",
    "clue",
    "contact",
    "attribute",
    "sanity",
    "erosion",
    "dark_card",
    "exposure",
    "unlock",
    "faction_stance",
    "person",
    "faction_pollution",
    "hand_card_remove",
    "faction_power",
    "industry_raid",
    "location_close",
    "faction_intel",
    "faction_personnel",
  ];
  static readonly EFFECT_WHENS: readonly string[] = ["always", "success", "partial", "failure"];
  static readonly HAND_TYPES: readonly string[] = ["action", "person", "dark", "item"];
  static readonly RANK_TIERS: readonly string[] = ["white", "cyan", "vermilion", "black"];
  static readonly ENDING_CATEGORIES: readonly string[] = ["victory", "failure", "withdraw"];
  static readonly DOCUMENT_KINDS: readonly string[] = [
    "cards",
    "targets",
    "rules",
    "effects",
    "triggers",
    "faction_decks",
    "lineages",
    "faction_relations",
    "events",
    "endings",
    "ranks",
    "branches",
  ];

  static attributeIds(): string[] {
    return [...AttributeSet.ATTRIBUTES];
  }
}
