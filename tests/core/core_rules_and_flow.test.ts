import { describe, expect, it } from 'vitest';
import { DEFAULT_MANIFEST_PATH, createBundledContentSource } from '../../src/core/app/bundled_content';
import { CardSystem } from '../../src/core/card_system';
import { DEFAULT_PORT_OPTIONS, GODOT_PARITY_PORT_OPTIONS } from '../../src/core/config/port_options';
import { ContentLoader } from '../../src/core/content/content_loader';
import { godotStringHash } from '../../src/core/gdcompat';
import { RngStream } from '../../src/core/rng/rng_stream';
import { CheckExecutor } from '../../src/core/rules/resolution/check_executor';
import { RunState } from '../../src/core/state/run_state';
import { gameData } from '../../src/data';

describe('core/content, card_system, month_flow, and D-08 switches', () => {
  it('loads all bundled JSON pack documents via MemoryContentSource + ContentLoader cleanly', () => {
    const loader = new ContentLoader(createBundledContentSource());
    const result = loader.loadFromManifest(DEFAULT_MANIFEST_PATH);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.db).not.toBeNull();
    expect(result.db!.getCards().length).toBeGreaterThan(10);
    expect(result.db!.getLineages().length).toBeGreaterThanOrEqual(4);
    expect(result.db!.getTargets().length).toBeGreaterThan(10);
    expect(result.db!.getEvents().length).toBeGreaterThan(10);
  });

  it('starts a run, advances month_flow through month 2, and roundtrips RunState JSON preserving RNG streams', () => {
    const firstLineage = gameData.lineages[0]?.id ?? '';
    const system = new CardSystem(DEFAULT_PORT_OPTIONS);
    expect(system.loadContent().ok).toBe(true);
    const startResult = system._startNewRun(42, firstLineage, 'yiti');
    expect(startResult.ok).toBe(true);
    expect(system.isRunStarted()).toBe(true);

    const state = system.getRunState()!;
    expect(state.month).toBe(1);
    expect(state.phase).toBe(RunState.PHASE_PLACEMENT);
    expect(state.hand.length).toBeGreaterThan(0);

    const flow = system.getMonthFlowService()!;
    const begin1 = flow.beginFirstMonth();
    expect(begin1.ok).toBe(true);

    const end1 = flow.endMonth();
    expect(end1.ok).toBe(true);
    while (state.phase === RunState.PHASE_MONTH_EVENT_RESPONSE) {
      const resp = flow.respondMonthEvent('decline');
      expect(resp.ok).toBe(true);
    }
    expect(state.phase).toBe(RunState.PHASE_MONTH_REPORT);

    const begin2 = flow.beginMonth();
    expect(begin2.ok).toBe(true);
    expect(state.month).toBe(2);
    expect(state.phase).toBe(RunState.PHASE_PLACEMENT);

    // JSON roundtrip including 64-bit PCG RNG streams
    const serialized = JSON.stringify(state.toDictionary());
    const parsed = JSON.parse(serialized) as Record<string, unknown>;
    const restored = RunState.fromDictionary(parsed, state.ruleConfig);
    expect(restored.month).toBe(state.month);
    expect(restored.revision).toBe(state.revision);
    expect(restored.hand).toEqual(state.hand);
    expect(restored.getRngStream('checks')!.randiRange(1, 1000)).toBe(
      state.getRngStream('checks')!.randiRange(1, 1000),
    );
  });

  it('respects D-08 switch enableExposureMonthlyDecayFix and CheckExecutor outcast lineage', () => {
    const firstLineage = gameData.lineages[0]?.id ?? '';

    const runOneMonthAdvance = (enableDecayFix: boolean): number => {
      const sys = new CardSystem({
        enableExposureMonthlyDecayFix: enableDecayFix,
        enableOutcastPhysiqueBonusFix: true,
      });
      sys.loadContent();
      sys._startNewRun(77, firstLineage, 'yiti');
      const st = sys.getRunState()!;
      sys.getExposureService()!.applyFlat(5, 'test', 'test', 'on_commit', 'test');
      const flow = sys.getMonthFlowService()!;
      expect(flow.beginFirstMonth().ok).toBe(true);
      expect(flow.endMonth().ok).toBe(true);
      while (st.phase === RunState.PHASE_MONTH_EVENT_RESPONSE) {
        flow.respondMonthEvent('decline');
      }
      expect(flow.beginMonth().ok).toBe(true);
      return st.exposure.total;
    };

    expect(runOneMonthAdvance(false)).toBe(5);
    expect(runOneMonthAdvance(true)).toBe(4);

    // Verify CheckExecutor preview adds +2 physique for outcast lineage when passed in context
    const exec = new CheckExecutor();
    const previewOutcast = exec.preview(
      { type: 'probability', attribute: 'physique', difficulty: 4 },
      { attributes: { physique: 2 }, lineage_id: 'lineage.outcast', modifiers: [], person_adjustments: {} },
    );
    expect(previewOutcast.attribute_value).toBe(4);

    // Parity options keep GODOT_PARITY_PORT_OPTIONS defaults disabled
    expect(GODOT_PARITY_PORT_OPTIONS.enableExposureMonthlyDecayFix).toBe(false);
    expect(GODOT_PARITY_PORT_OPTIONS.enableOutcastPhysiqueBonusFix).toBe(false);
  });

  it('produces deterministic 32-bit unsigned godotStringHash & RngStream outputs', () => {
    const h1 = godotStringHash('detonation_event_001');
    const h2 = godotStringHash('detonation_event_001');
    expect(h1).toBe(h2);
    expect(Number.isInteger(h1)).toBe(true);
    expect(h1).toBeGreaterThanOrEqual(0);

    const s1 = new RngStream(12345, 'checks');
    const s2 = new RngStream(12345, 'checks');
    expect([s1.randf(), s1.randiRange(1, 100), s1.randf()]).toEqual([
      s2.randf(),
      s2.randiRange(1, 100),
      s2.randf(),
    ]);
  });
});
