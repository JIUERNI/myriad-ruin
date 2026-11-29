// Source: Myriad_Ruin/src/app/run_context_factory.gd

import type { CardSystem } from "../card_system";
import { FactionInsertPositionQuery } from "../commands/faction_insert_position_query";
import { GameContext } from "../commands/game_context";
import { MonthFlowResultAssembler } from "../commands/month_flow_result_assembler";
import { InterestService } from "../rules/economy/interest_service";
import { NonAttackService } from "../rules/endgame/non_attack_service";
import { RankService } from "../rules/rank/rank_service";

export class RunContextFactory {
  static make(system: CardSystem | null): GameContext {
    const ctx = new GameContext();
    RunContextFactory.fill(ctx, system);
    return ctx;
  }

  static fill(ctx: GameContext | null, system: CardSystem | null): void {
    if (ctx === null || system === null) {
      return;
    }
    ctx.portOptions = system.getPortOptions();
    ctx.state = system.getRunState();
    ctx.content = system.getContentDb();
    ctx.snapshots = system.getSnapshotBuilder();
    ctx.placement = system.getPlacementService();
    ctx.hand = system.getHandService();
    ctx.factionDeck = system.getFactionDeckService();
    ctx.monthFlow = system.getMonthFlowService();
    ctx.exposure = system.getExposureService();
    ctx.dark = system.getDarkCardRulesService();
    ctx.effects = system.getEffectResolver();
    ctx.vision = system.getVisionService();
    ctx.interest = new InterestService(ctx.state);
    ctx.rank = new RankService(ctx.state, ctx.content);
    ctx.nonAttack = new NonAttackService(ctx.state, ctx.content);
    ctx.assembler = new MonthFlowResultAssembler(
      ctx.state,
      ctx.content,
      ctx.factionDeck,
      ctx.snapshots,
    );
    ctx.insertPositions = new FactionInsertPositionQuery(
      ctx.state,
      ctx.content,
      ctx.placement,
      ctx.factionDeck,
      ctx.dark,
    );
  }
}
