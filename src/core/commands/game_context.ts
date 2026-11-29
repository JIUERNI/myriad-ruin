// Source: Myriad_Ruin/src/core/command/game_context.gd

import type { CardSystem } from "../card_system";
import { DEFAULT_PORT_OPTIONS, type PortBehaviorOptions } from "../config/port_options";
import type { ContentDB } from "../content/content_db";
import type { InterestService } from "../rules/economy/interest_service";
import type { NonAttackService } from "../rules/endgame/non_attack_service";
import type { ExposureService } from "../rules/exposure_service";
import type { DarkCardRulesService } from "../rules/faction/dark_card_rules_service";
import type { FactionDeckService } from "../rules/faction/faction_deck_service";
import type { HandService } from "../rules/hand_service";
import type { MonthFlowService } from "../rules/month_flow/month_flow_service";
import type { PlacementService } from "../rules/placement_service";
import type { RankService } from "../rules/rank/rank_service";
import type { EffectResolver } from "../rules/resolution/effect_resolver";
import type { VisionService } from "../rules/vision/vision_service";
import type { RunState } from "../state/run_state";
import { CardSnapshot } from "../view/card_snapshot";
import type { SnapshotBuilder } from "../view/snapshot_builder";
import type { FactionInsertPositionQuery } from "./faction_insert_position_query";
import type { MonthFlowResultAssembler } from "./month_flow_result_assembler";

export class GameContext {
  state: RunState | null = null;
  content: ContentDB | null = null;
  snapshots: SnapshotBuilder | null = null;

  placement: PlacementService | null = null;
  hand: HandService | null = null;
  factionDeck: FactionDeckService | null = null;
  monthFlow: MonthFlowService | null = null;
  exposure: ExposureService | null = null;
  dark: DarkCardRulesService | null = null;
  effects: EffectResolver | null = null;
  vision: VisionService | null = null;
  interest: InterestService | null = null;
  rank: RankService | null = null;
  nonAttack: NonAttackService | null = null;

  assembler: MonthFlowResultAssembler | null = null;
  insertPositions: FactionInsertPositionQuery | null = null;
  portOptions: PortBehaviorOptions = DEFAULT_PORT_OPTIONS;

  pendingCandidate: CardSystem | null = null;

  currentSnapshot(): CardSnapshot {
    if (this.snapshots === null) {
      return new CardSnapshot();
    }
    return this.snapshots.build(this.state, this.content, this.factionDeck);
  }

  isReady(): boolean {
    return this.state !== null && this.content !== null && this.snapshots !== null;
  }
}
