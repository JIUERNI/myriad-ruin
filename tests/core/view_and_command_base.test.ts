import { describe, expect, it } from 'vitest';
import {
  ALL_COMMAND_IDS,
  CommandIds,
  isKnownCommandId,
} from '../../src/core/commands/command_ids';
import { CommandResult } from '../../src/core/commands/command_result';
import { CommandTransaction } from '../../src/core/commands/command_transaction';
import { EndingDefinition } from '../../src/core/content/ending_definition';
import { RuleConfig } from '../../src/core/content/rule_config';
import { RunState } from '../../src/core/state/run_state';
import { StateResult } from '../../src/core/state/state_result';
import {
  CardSnapshot,
  CardView,
  EndingView,
  FactionView,
  MapView,
  MonthView,
  RulesView,
  ViewKeys,
  ViewRequest,
} from '../../src/core/view';

describe('core/view and core/view/player DTOs', () => {
  it('enforces FactionView locked-visibility contract and MapView runStarted money key', () => {
    const locked = FactionView.fromData({ unlocked: false, faction_id: 'jiulv', power: 99 });
    expect(locked.toViewData()).toEqual({ unlocked: false });

    const preRunMap = MapView.fromData({ revision: 0, month: 0, phase: '' });
    expect(Object.prototype.hasOwnProperty.call(preRunMap.toViewData(), 'money')).toBe(false);
    expect(ViewKeys.missing(ViewKeys.MAP, preRunMap.toViewData())).toEqual([]);

    const activeMap = MapView.fromData({ revision: 1, month: 1, phase: 'placement', money: 5 });
    expect(activeMap.toViewData().money).toBe(5);
  });

  it('projects CardSnapshot, EndingView, RulesView, and MonthView cleanly', () => {
    const snap = new CardSnapshot();
    const card = new CardView();
    card.instanceId = 'inst.0001';
    card.definitionId = 'card.action.generic';
    snap.hand.push(card);

    const copy = snap.deepViewCopy();
    copy.hand[0]!.definitionId = 'mutated';
    expect(snap.hand[0]!.definitionId).toBe('card.action.generic');

    const endingDef = new EndingDefinition();
    endingDef.id = 'ending.trim_entity';
    endingDef.outcomeName = 'trimentity_of_done';
    endingDef.category = 'victory';
    endingDef.title = '修剪完成';
    endingDef.body = '正文';
    const month = MonthView.fromData({
      month: 4,
      phase: 'month_report',
      ending: endingDef.id,
      ending_view: EndingView.fromDefinition(endingDef)?.toViewData(),
      run_ended: true,
    });
    expect(month.endingView?.title).toBe('修剪完成');
    expect(month.runEnded).toBe(true);

    const rules = RulesView.fromRule(new RuleConfig());
    expect(rules.toDictionary().exposure_danger_threshold).toBe(90);
    expect(ViewRequest.isKnown(ViewRequest.MAP)).toBe(true);
    expect(ViewRequest.isKnown(ViewRequest.RULES)).toBe(true);
  });
});

describe('core/commands base classes', () => {
  it('registers all 55 CommandIds and wraps StateResult cleanly', () => {
    expect(ALL_COMMAND_IDS).toHaveLength(55); // 2026-11-28 补 SECT_TOURNAMENT
    expect(isKnownCommandId(CommandIds.CREATE_NEW_RUN)).toBe(true);
    expect(isKnownCommandId('unknown_cmd')).toBe(false);

    const runState = new RunState(new RuleConfig(), 2, 12345);
    runState.advanceRevision();
    const stateRes = StateResult.success({ delta: 1 }).withEvent('test_event', { x: 2 });
    const cmdRes = CommandResult.fromStateResult(stateRes, runState);
    expect(cmdRes.ok).toBe(true);
    expect(cmdRes.revision).toBe(1);
    expect(cmdRes.events).toHaveLength(1);
  });

  it('rolls back RunState in-place via CommandTransaction', () => {
    const state = new RunState(new RuleConfig(), 3, 999);
    state.month = 3;
    state.clueCount = 1;

    const tx = new CommandTransaction();
    expect(tx.begin(state)).toBe(true);
    expect(tx.isActive()).toBe(true);

    state.month = 99;
    state.clueCount = 42;
    expect(tx.rollback(state)).toBe(true);
    expect(tx.isActive()).toBe(false);
    expect(state.month).toBe(3);
    expect(state.clueCount).toBe(1);
  });
});
