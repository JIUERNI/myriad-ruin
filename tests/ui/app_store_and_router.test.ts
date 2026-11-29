import { describe, expect, it } from 'vitest';
import { gameData } from '../../src/data';
import { useGameStore } from '../../src/ui/app/store';

describe('ui/app store, page_controller, and intent_router E2E flow', () => {
  it('plays from MainMenu through Month 3 end and dark insert via intents', () => {
    const store = useGameStore.getState();
    const lineageId = gameData.lineages[0]?.id ?? 'lineage.noble';

    // 1. MainMenu -> Opening（序章）-> LineageSelect
    store.dispatch({ type: 'new_run' });
    expect(useGameStore.getState().router.currentPage).toBe('Opening');
    store.dispatch({ type: 'opening_next' });
    store.dispatch({ type: 'opening_next' });
    expect(useGameStore.getState().router.currentPage).toBe('LineageSelect');

    // 2. lineage_select -> 家世 VN -> 收束 -> GameMap (Month 1)
    store.dispatch({ type: 'lineage_select', lineageId, factionId: 'yiti' });
    expect(useGameStore.getState().router.currentPage).toBe('Opening');
    for (let i = 0; i < 12; i += 1) {
      if (useGameStore.getState().router.currentPage === 'GameMap') break;
      store.dispatch({ type: 'opening_next' });
    }
    let st = useGameStore.getState();
    expect(st.router.currentPage).toBe('GameMap');
    expect(st.views.map.month).toBe(1);
    expect(st.views.hand.length).toBeGreaterThan(0);
    expect(st.animQueue.some((e) => e.type === 'card_drawn')).toBe(true);
    st.drainAnimEvents();

    // Locked faction click stays on GameMap and shows toast
    store.dispatch({ type: 'open_faction', factionId: 'nantianmen' });
    expect(useGameStore.getState().router.currentPage).toBe('GameMap');
    expect(useGameStore.getState().toasts.length).toBeGreaterThan(0);

    // 3. Open tavern -> commit 1 action card -> check resolved & anim event
    store.dispatch({ type: 'open_location', locationId: 'tavern' });
    expect(useGameStore.getState().router.currentPage).toBe('LocationDetail');
    const firstActionCard = useGameStore
      .getState()
      .views.hand.find((c) => String(c.type) === 'action');
    expect(firstActionCard).toBeDefined();
    store.dispatch({
      type: 'request_location_confirm',
      locationId: 'tavern',
      slotIndex: 0,
      cardInstanceId: String(firstActionCard!.instance_id),
    });
    expect(useGameStore.getState().animQueue.some((e) => e.type === 'card_committed')).toBe(true);
    useGameStore.getState().drainAnimEvents();

    // Back to GameMap and advance through Month 1 -> 2 -> 3 -> 4
    store.dispatch({ type: 'navigate', page: 'GameMap' });
    expect(useGameStore.getState().router.currentPage).toBe('GameMap');

    for (const expectedMonth of [1, 2, 3]) {
      expect(useGameStore.getState().views.map.month).toBe(expectedMonth);
      store.dispatch({ type: 'end_month' });
      let guard = 0;
      while (useGameStore.getState().router.currentPage === 'MonthEvent' && guard++ < 10) {
        const monthData = useGameStore.getState().views.month;
        const events = Array.isArray(monthData.events) ? monthData.events : [];
        const evtId = String((events[0] as Record<string, unknown> | undefined)?.event_id ?? '');
        useGameStore.getState().dispatch({
          type: 'event_response',
          eventId: evtId,
          responseId: 'decline',
        });
      }
      expect(useGameStore.getState().router.currentPage).toBe('MonthReport');
      useGameStore.getState().dispatch({ type: 'month_report_continue' });
      expect(useGameStore.getState().router.currentPage).toBe('GameMap');
    }

    st = useGameStore.getState();
    expect(st.views.map.month).toBe(4);
    expect(st.animQueue.some((e) => e.type === 'month_advanced')).toBe(true);
    st.drainAnimEvents();

    // 4. FactionDetail: home training + intervention card-type guard + dark insert full cycle (Month 4)
    store.dispatch({ type: 'open_faction', factionId: 'yiti' });
    expect(useGameStore.getState().router.currentPage).toBe('FactionDetail');

    const attrsBefore = (useGameStore.getState().views.map.attributes as Record<string, number>) ?? {};
    const physiqueBefore = attrsBefore.physique ?? 0;
    store.dispatch({ type: 'commit_home_training', attr: 'physique' });
    const attrsAfter = (useGameStore.getState().views.map.attributes as Record<string, number>) ?? {};
    expect(attrsAfter.physique).toBe(physiqueBefore + 1);

    const darkCardMonth4 = useGameStore
      .getState()
      .views.hand.find((c) => String(c.type) === 'dark');
    const actionCardMonth4 = useGameStore
      .getState()
      .views.hand.find((c) => String(c.type) === 'action');
    expect(darkCardMonth4).toBeDefined();
    expect(actionCardMonth4).toBeDefined();

    // Wrong card type passed to faction intervention slot must reject cleanly without swapping
    store.dispatch({
      type: 'request_faction_confirm',
      factionId: 'yiti',
      cardInstanceId: String(darkCardMonth4!.instance_id),
    });
    expect(useGameStore.getState().router.currentPage).toBe('FactionDetail');
    expect(useGameStore.getState().toasts.at(-1)?.message).toContain('行动牌');

    // Valid action card -> ConfirmPanel -> confirm_submit -> FactionDetail
    store.dispatch({
      type: 'request_faction_confirm',
      factionId: 'yiti',
      cardInstanceId: String(actionCardMonth4!.instance_id),
    });
    expect(useGameStore.getState().router.currentPage).toBe('ConfirmPanel');
    store.dispatch({ type: 'confirm_submit' });
    expect(useGameStore.getState().router.currentPage).toBe('FactionDetail');
    useGameStore.getState().drainAnimEvents();

    // Open DarkInsert -> reject action card -> select band -> submit dark card -> DarkInsert
    store.dispatch({ type: 'open_dark_insert', factionId: 'yiti' });
    expect(useGameStore.getState().router.currentPage).toBe('DarkInsert');
    store.dispatch({
      type: 'request_insert_confirm',
      factionId: 'yiti',
      position: 'bottom',
      cardInstanceId: String(actionCardMonth4!.instance_id),
    });
    expect(useGameStore.getState().router.currentPage).toBe('DarkInsert');
    expect(useGameStore.getState().toasts.at(-1)?.message).toContain('暗牌');

    store.dispatch({ type: 'dark_slot_select', position: 'bottom' });
    store.dispatch({
      type: 'request_insert_confirm',
      factionId: 'yiti',
      position: 'bottom',
      cardInstanceId: String(darkCardMonth4!.instance_id),
    });
    expect(useGameStore.getState().router.currentPage).toBe('ConfirmPanel');
    store.dispatch({ type: 'confirm_submit' });
    st = useGameStore.getState();
    expect(st.router.currentPage).toBe('DarkInsert');
    expect(st.animQueue.some((e) => e.type === 'dark_inserted')).toBe(true);
    expect(st.views.factions.yiti?.dark_inserts_this_month).toBe(1);
    st.drainAnimEvents();

    // 5. ESC navigation & pause menu
    useGameStore.getState().handleEscape();
    expect(useGameStore.getState().router.currentPage).toBe('FactionDetail');
    useGameStore.getState().handleEscape();
    expect(useGameStore.getState().router.currentPage).toBe('GameMap');
    useGameStore.getState().handleEscape();
    expect(useGameStore.getState().router.pauseOpen).toBe(true);
    useGameStore.getState().handleEscape();
    expect(useGameStore.getState().router.pauseOpen).toBe(false);

    // 6. Export and restore save JSON
    const exported = useGameStore.getState().exportSaveJson();
    expect(exported).not.toBeNull();
    useGameStore.getState().dispatch({ type: 'return_to_main_menu' });
    expect(useGameStore.getState().router.currentPage).toBe('MainMenu');
    expect(useGameStore.getState().importSaveJson(exported!)).toBe(true);
    expect(useGameStore.getState().router.currentPage).toBe('GameMap');
    expect(useGameStore.getState().views.map.month).toBe(4);
  });
});
