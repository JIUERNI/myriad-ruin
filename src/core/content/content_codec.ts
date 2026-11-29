// Source: Myriad_Ruin/src/cards/content/content_codec.gd

import type { CardDefinition } from "./card_definition";
import type { ContentDocument } from "./content_document";
import type { ContentManifest } from "./content_manifest";
import type { EndingDefinition } from "./ending_definition";
import type { FactionDeckDefinition } from "./faction_deck_definition";
import type { LineageDefinition } from "./lineage_definition";
import type { PlacementTargetDefinition } from "./placement_target_definition";
import type { RankBranchDefinition } from "./rank_branch_definition";
import type { RankDefinition } from "./rank_definition";
import type { RuleConfig } from "./rule_config";

export abstract class ContentCodec {
  decodeManifest(_data: Record<string, unknown>, _sourcePath: string): ContentManifest | null {
    return null;
  }

  decodeDocument(_data: Record<string, unknown>, _sourceFile: string): ContentDocument | null {
    return null;
  }

  decodeCard(_data: Record<string, unknown>, _sourceFile: string, _sourcePath: string): CardDefinition | null {
    return null;
  }

  decodeTarget(
    _data: Record<string, unknown>,
    _sourceFile: string,
    _sourcePath: string,
  ): PlacementTargetDefinition | null {
    return null;
  }

  decodeRules(_data: Record<string, unknown>, _sourceFile: string): RuleConfig | null {
    return null;
  }

  decodeFactionDeck(
    _data: Record<string, unknown>,
    _sourceFile: string,
    _sourcePath: string,
  ): FactionDeckDefinition | null {
    return null;
  }

  decodeLineage(_data: Record<string, unknown>, _sourceFile: string): LineageDefinition | null {
    return null;
  }

  decodeFactionRelation(_data: Record<string, unknown>): Record<string, unknown> {
    return {};
  }

  decodeEnding(_data: Record<string, unknown>, _sourceFile: string): EndingDefinition | null {
    return null;
  }

  decodeRank(_data: Record<string, unknown>, _sourceFile: string): RankDefinition | null {
    return null;
  }

  decodeBranch(_data: Record<string, unknown>, _sourceFile: string): RankBranchDefinition | null {
    return null;
  }

  decodeEvent(
    _data: Record<string, unknown>,
    _sourceFile: string,
    _sourcePath: string,
  ): Record<string, unknown> {
    return {};
  }

  encodeFactionDeck(_deck: FactionDeckDefinition | null): Record<string, unknown> {
    return {};
  }
}
