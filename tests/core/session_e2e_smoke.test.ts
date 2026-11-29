import { describe, expect, it } from 'vitest';
import {
  CommandIds,
  EventLogView,
  FactionView,
  HandView,
  LineageCatalogView,
  LocationView,
  MapView,
  MonthView,
  RulesView,
  RunState,
  ViewRequest,
  createSession,
  submit,
  view,
} from '../../src/core';
import { gameData } from '../../src/data';

describe('core/index E2E smoke test (createSession -> submit -> view)', () => {
  it('runs new run -> begin_first_month -> end_month -> begin_month -> read all PlayerViews', () => {
    const lineageId = gameData.lineages[0]?.id ?? '';
    const session = createSession();

    // Pre-run lineages catalog & rules queries work cleanly
    const lineagesView = view(session, ViewRequest.LINEAGES) as LineageCatalogView;
    expect(lineagesView.toDictionary().entries.length).toBeGreaterThanOrEqual(4);
    const rulesView = view(session, ViewRequest.RULES) as RulesView;
    expect(rulesView.toDictionary().action_budget_per_month).toBeGreaterThan(0);

    // 1. create_new_run
    const createRes = submit(session, {
      type: CommandIds.CREATE_NEW_RUN,
      lineage_id: lineageId,
      faction_id: 'yiti',
      seed: 1024,
    });
    expect(createRes.ok).toBe(true);
    expect(createRes.snapshot).not.toBeNull();
    expect(createRes.snapshot!.month).toBe(1);
    expect(createRes.snapshot!.phase).toBe(RunState.PHASE_PLACEMENT);

    // 2. begin_first_month
    const begin1 = submit(session, { type: CommandIds.BEGIN_FIRST_MONTH });
    expect(begin1.ok).toBe(true);

    // Read PlayerViews during placement
    const mapView = view(session, ViewRequest.MAP) as MapView;
    const mapData = mapView.toViewData();
    expect(mapData.month).toBe(1);
    expect(mapData.phase).toBe(RunState.PHASE_PLACEMENT);

    const handView = view(session, ViewRequest.HAND) as HandView;
    expect(handView.toViewData().length).toBeGreaterThan(0);

    const factionView = view(session, ViewRequest.FACTION, { factionId: 'yiti' }) as FactionView;
    expect(factionView.toViewData().unlocked).toBe(true);
    expect(factionView.toViewData().faction_id).toBe('yiti');

    const locationView = view(session, ViewRequest.LOCATION, { locationId: 'tavern' }) as LocationView;
    expect(locationView.toViewData().location_id).toBe('tavern');

    // 3. end_month -> drain any month events -> begin_month (month 2)
    const end1 = submit(session, { type: CommandIds.END_MONTH });
    expect(end1.ok).toBe(true);

    let monthData = (view(session, ViewRequest.MONTH) as MonthView).toViewData();
    while (monthData.phase === RunState.PHASE_MONTH_EVENT_RESPONSE) {
      const resp = submit(session, {
        type: CommandIds.RESPOND_MONTH_EVENT,
        response_id: 'decline',
      });
      expect(resp.ok).toBe(true);
      monthData = (view(session, ViewRequest.MONTH) as MonthView).toViewData();
    }
    expect(monthData.phase).toBe(RunState.PHASE_MONTH_REPORT);

    const begin2 = submit(session, { type: CommandIds.BEGIN_MONTH });
    expect(begin2.ok).toBe(true);
    expect(begin2.snapshot!.month).toBe(2);

    const logView = view(session, ViewRequest.EVENT_LOG) as EventLogView;
    expect(logView.toViewData().length).toBeGreaterThan(0);
  });
});
