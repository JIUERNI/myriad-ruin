import { describe, expect, it } from 'vitest';
import { RuleConfig } from '../../src/core/content/rule_config';
import { BLineTakeoverService } from '../../src/core/rules/endgame/b_line_takeover_service';
import { EndgameActionService } from '../../src/core/rules/endgame/endgame_action_service';
import { NonAttackService } from '../../src/core/rules/endgame/non_attack_service';
import { InterestService } from '../../src/core/rules/economy/interest_service';
import { SanctumWitnessService } from '../../src/core/rules/economy/sanctum_witness_service';
import { ExposureService } from '../../src/core/rules/exposure_service';
import { FactionAftermathService } from '../../src/core/rules/faction/faction_aftermath_service';
import { FactionCardContext } from '../../src/core/rules/faction/faction_card_context';
import { FactionCardHandler } from '../../src/core/rules/faction/faction_card_handler';
import { FactionCardResolver } from '../../src/core/rules/faction/faction_card_resolver';
import { PersonQuestService } from '../../src/core/rules/person/person_quest_service';
import { HomeTrainingService } from '../../src/core/rules/rank/home_training_service';
import { ItemUseService } from '../../src/core/rules/rank/item_use_service';
import { RankService } from '../../src/core/rules/rank/rank_service';
import { StageService } from '../../src/core/rules/stage/stage_service';
import { CardDefinition } from '../../src/core/content/card_definition';
import { CardInstance } from '../../src/core/state/card_instance';
import { RunFlags } from '../../src/core/state/run_flags';
import { RunState } from '../../src/core/state/run_state';

describe('economy, rank, person, endgame, and faction aftermath services', () => {
  it('handles InterestService mid/late issuance, payment, and overdue death', () => {
    const state = new RunState(new RuleConfig(), 1, 42);
    state.worldStage = StageService.MID;
    const interest = new InterestService(state);

    const issued = interest.onMonthStart(5);
    expect(issued.ok).toBe(true);
    expect(state.economy.isActive()).toBe(true);

    state.player.earnMoney(15, 'test');
    expect(interest.pay().ok).toBe(true);
    expect(state.economy.isActive()).toBe(false);

    interest.onMonthStart(15);
    state.player.forceAttribute('physique', 5);
    const overdue = interest.onMonthEnd(20);
    expect(overdue.agent_death).toBe(true);
  });

  it('handles SanctumWitnessService activation, sales, and overdue death', () => {
    const state = new RunState(new RuleConfig(), 1, 43);
    const sanctum = new SanctumWitnessService(state);
    expect(sanctum.activate().ok).toBe(true);
    expect(sanctum.addWitness(4).details.segments).toBe(4);
    expect(sanctum.sellWitness(1).details.money_gained).toBe(3);

    sanctum.triggerNamed(4);
    state.player.earnMoney(5, 'defer');
    expect(sanctum.deferNamed().ok).toBe(true);
    expect(state.economy.namedDueMonth()).toBe(6);

    const endRes = sanctum.onMonthEnd(6);
    expect(endRes.named_death).toBe(true);
  });

  it('handles HomeTrainingService origin guard and meditate exposure', () => {
    const state = new RunState(new RuleConfig(), 1, 44);
    state.vision.initializeOrigin('yiti');
    const exposure = new ExposureService(state, state.ruleConfig);
    const training = new HomeTrainingService(state, exposure);

    expect(training.train('jiulv', HomeTrainingService.TRAIN_EXERCISE).ok).toBe(false);
    const res = training.train('yiti', HomeTrainingService.TRAIN_MEDITATE);
    expect(res.ok).toBe(true);
    expect(state.player.attribute('immortal_art')).toBe(1);
    expect(state.exposure.total).toBe(1);
  });

  it('handles ItemUseService consumption and RankService guarantor clearance', () => {
    const state = new RunState(new RuleConfig(), 1, 45);
    const inst = CardInstance.create('inst.0001', 'card.item.ancestral', RunState.OWNER_PLAYER, 1, 'test');
    state.addInstance(inst);
    state.addToHand(inst.instanceId);
    state.items.add(inst.instanceId, inst.definitionId, 'ancestral', '');

    const itemUse = new ItemUseService(state, null);
    expect(itemUse.consume(inst.instanceId).ok).toBe(true);
    expect(state.isInHand(inst.instanceId)).toBe(false);

    state.ranks.addGuarantor('person.yiti.tie_shou');
    const rankSvc = new RankService(state, null);
    expect(rankSvc.onClearance('exposure').details.implicated).toEqual(['person.yiti.tie_shou']);
  });

  it('handles PersonQuestService advancement and BLineTakeoverService + NonAttackService + EndgameActionService', () => {
    const state = new RunState(new RuleConfig(), 8, 46);
    state.month = 8;
    state.worldStage = StageService.MID;
    for (const fid of ['yiti', 'jiulv', 'data_sanctum', 'nantianmen']) {
      state.ensureFactionDeck(fid);
    }

    state.persons.add('p1', 'card.person.yiti.tie_shou', {
      path_branches: [
        { path_index: 0, name: 'b0', origin: 'artisan', craft: 'hand', target_faction: 'yiti', attribute_deltas: { physique: 1 }, monthly_resource: { money: 1 }, death_trigger: 'x' },
        { path_index: 1, name: 'b1', origin: 'merchant', craft: 'hand', target_faction: 'yiti', attribute_deltas: {}, monthly_resource: { money: 1 }, death_trigger: 'y' },
        { path_index: 2, name: 'b2', origin: 'none', craft: 'hand', target_faction: 'yiti', attribute_deltas: {}, monthly_resource: { money: 2 }, death_trigger: 'z' },
      ],
    });
    state.persons.assign('p1', 'yiti');
    const quest = new PersonQuestService(state);
    expect(quest.advance('p1', 0).ok).toBe(true);
    expect(quest.advance('p1').ok).toBe(true);
    expect(quest.advance('p1').ok).toBe(true);
    expect(state.player.attribute('reputation')).toBe(1);

    const bLine = new BLineTakeoverService(state);
    state.getFactionDeck('yiti')!.condition.setPollution(40);
    expect(bLine.onMonthEnd().pressure).toBe(1);

    const nonAttack = new NonAttackService(state, null, state.ruleConfig);
    state.ranks.setTier('yiti', 3);
    expect(nonAttack.canDeclare().ok).toBe(true);
    expect(nonAttack.calculateThreshold()).toBe(90);
    state.getFactionDeck('yiti')!.condition.markCollapsed();
    state.getFactionDeck('jiulv')!.condition.markCollapsed();
    state.getFactionDeck('data_sanctum')!.condition.markCollapsed();
    expect(nonAttack.calculateThreshold()).toBe(30);

    const endgameActions = new EndgameActionService(state, null);
    state.player.forceAttribute('immortal_art', 5);
    expect(endgameActions.tameDragon().ok).toBe(true);
    expect(nonAttack.calculateThreshold()).toBe(0);
    const naRes = nonAttack.declareAndResolve(false);
    expect(naRes.ok).toBe(true);
    expect(naRes.details.ending).toBe(NonAttackService.ENDING_TRIM_ENTITY);
  });

  it('handles FactionCardResolver dispatch and FactionAftermathService month start resolution', () => {
    const resolver = new FactionCardResolver();
    const customHandler = new (class extends FactionCardHandler {
      override handle(context: FactionCardContext): Record<string, unknown>[] {
        return [{ handled: context.factionId }];
      }
    })();
    resolver.getRegistry().register('custom', customHandler);
    const card = new CardDefinition();
    card.typeProfile = { handler_id: 'custom' };
    const ctx = new FactionCardContext();
    ctx.factionId = 'yiti';
    ctx.card = card;
    expect(resolver.resolve(ctx)).toEqual([{ handled: 'yiti' }]);

    const state = new RunState(new RuleConfig(), 4, 47);
    state.ensureFactionDeck('yiti');
    state.flags[`${RunFlags.PREFIX_FACTION_NEXT_AUDIT}yiti`] = true;
    state.flow.setFactionRelationsPending([{ faction_a: 'yiti', faction_b: 'jiulv', delta: -1 }]);
    const aftermath = new FactionAftermathService(state);
    const out = aftermath.resolveMonthStart(new ExposureService(state, state.ruleConfig));
    expect(out.audits).toHaveLength(1);
    expect(out.relations).toHaveLength(1);
    expect(state.exposure.total).toBe(5);
    expect(state.flow.factionRelation('yiti', 'jiulv')).toBe(-1);
  });
});
