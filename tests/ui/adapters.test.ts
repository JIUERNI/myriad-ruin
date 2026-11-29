import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
import { setLocale } from '../../src/i18n';
import {
  adaptConfirmPanel,
  adaptDarkInsert,
  adaptFactionDetail,
  adaptLineageSelect,
  adaptLocationDetail,
  adaptMainMenu,
  adaptMapView,
  adaptMonthEvent,
  adaptMonthReport,
  adaptPauseMenu,
  adaptTutorialOverlay,
  clearStoredSave,
  exportSessionSaveJson,
  hasStoredSave,
  importSessionSaveJson,
  restoreSessionFromStorage,
  saveSessionToStorage,
  toggleAppLocale,
} from '../../src/ui/adapters';

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

describe('UI adapters & platform bridge', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    setLocale('zh_CN');
    const mem = new MemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: mem },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    setLocale('zh_CN');
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, 'window');
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it('adapts all core session views into typed Screen DTOs across a month cycle', () => {
    const session = createSession();
    const lineagesRaw = (view(session, ViewRequest.LINEAGES) as LineageCatalogView).toDictionary();
    const lineageDto = adaptLineageSelect({ catalog: lineagesRaw });
    expect(lineageDto.lineages.length).toBe(4);
    expect(lineageDto.originFactions.map((f) => f.id)).toEqual(['yiti', 'jiulv', 'data_sanctum']);
    expect(lineageDto.openingVnPages.length).toBeGreaterThan(2);

    const startRes = submit(session, {
      type: CommandIds.CREATE_NEW_RUN,
      lineage_id: 'lineage.noble',
      faction_id: 'yiti',
      seed: 1024,
    });
    expect(startRes.ok).toBe(true);

    const mapData = (view(session, ViewRequest.MAP) as MapView).toViewData();
    const handData = (view(session, ViewRequest.HAND) as HandView).toViewData() as Record<
      string,
      unknown
    >[];
    const rulesData = (view(session, ViewRequest.RULES) as RulesView).toDictionary();
    const factions: Record<string, Record<string, unknown>> = {};
    for (const fid of ['yiti', 'jiulv', 'data_sanctum', 'nantianmen']) {
      factions[fid] = (view(session, ViewRequest.FACTION, { factionId: fid }) as FactionView).toViewData();
    }

    const mapDto = adaptMapView({ map: mapData, hand: handData, rules: rulesData, factions });
    expect(mapDto.month).toBe(1);
    expect(mapDto.factions.find((f) => f.factionId === 'yiti')?.unlocked).toBe(true);
    expect(mapDto.locations.length).toBe(7);
    expect(mapDto.hand.length).toBeGreaterThan(0);

    const locData = (
      view(session, ViewRequest.LOCATION, { locationId: 'tavern' }) as LocationView
    ).toViewData();
    const locDto = adaptLocationDetail({
      location: locData,
      hand: handData,
      map: mapData,
      rules: rulesData,
    });
    expect(locDto.locationId).toBe('tavern');
    expect(locDto.slots.length).toBeGreaterThan(0);
    expect(locDto.slots[0]?.label).toBe('听书');
    expect(locDto.slots[0]?.resolutionTiming).toBe('落子即结');

    const evBlockedDto = adaptMonthEvent({
      month: {
        month: 1,
        events: [
          {
            event_id: 'event.toll_hike',
            display_name: '加征三成',
            display_text: 'test',
            responses: [
              { response_id: 'accept', label: '接受', enabled: false, blocked_reason: 'NOT_ENOUGH_MONEY' },
            ],
          },
        ],
      },
    });
    expect(evBlockedDto.options[0]?.disabledReason).toBe('金钱不足');

    const factionDto = adaptFactionDetail({
      faction: factions.yiti!,
      hand: handData,
      map: mapData,
    });
    expect(factionDto.factionId).toBe('yiti');
    expect(factionDto.subMenuSections).toHaveLength(5);
    expect(factionDto.canInsertDark).toBe(false);
    expect(factionDto.darkInsertReason).toBe('第 4 月起开放');

    const darkDto = adaptDarkInsert({
      faction: factions.yiti!,
      hand: handData,
      map: mapData,
      rules: rulesData,
    });
    expect(darkDto.bands).toHaveLength(3);

    const confirmDto = adaptConfirmPanel({
      kind: 'location',
      locationId: 'tavern',
      slotIndex: 0,
      slotLabel: locDto.slots[0]?.label,
      cardInstanceId: mapDto.hand[0]!.instanceId,
      cardTitle: mapDto.hand[0]!.title,
    });
    expect(confirmDto.title).toContain(locDto.label);

    submit(session, { type: CommandIds.BEGIN_FIRST_MONTH });
    submit(session, {
      type: CommandIds.COMMIT_CARD,
      card_instance_id: mapDto.hand[0]!.instanceId,
      target_id: 'target.slot.tavern.listen',
    });
    submit(session, { type: CommandIds.END_MONTH });

    let monthData = (view(session, ViewRequest.MONTH) as MonthView).toViewData();
    if (monthData.phase === RunState.PHASE_MONTH_EVENT_RESPONSE) {
      const evDto = adaptMonthEvent({ month: monthData, map: mapData });
      expect(evDto.options.length).toBeGreaterThan(0);
      while (monthData.phase === RunState.PHASE_MONTH_EVENT_RESPONSE) {
        submit(session, { type: CommandIds.RESPOND_MONTH_EVENT, response_id: 'decline' });
        monthData = (view(session, ViewRequest.MONTH) as MonthView).toViewData();
      }
    }

    const logData = (view(session, ViewRequest.EVENT_LOG) as EventLogView).toViewData() as Record<
      string,
      unknown
    >[];
    const reportDto = adaptMonthReport({ month: monthData, map: mapData, eventLog: logData });
    expect(reportDto.month).toBe(1);
    expect(reportDto.decisions.length).toBeGreaterThan(0);
    expect(reportDto.resourceDeltas?.length).toBeGreaterThanOrEqual(2);

    const codeTokenRegex = /\b[A-Z0-9_]{3,}\b|[a-z]+_[a-z0-9_]+|[a-z0-9_]+(?:\.[a-z0-9_]+)+/;
    for (const d of reportDto.decisions) {
      expect(d, `Decision leaked code token: ${d}`).not.toMatch(codeTokenRegex);
      expect(d, `Decision leaked English outcome: ${d}`).not.toMatch(/\b(declined|accepted|success|failure|passed|failed)\b/i);
    }
    const declinedSample = adaptMonthReport({
      month: {
        month: 1,
        summary: {
          event_responses: [{ event_id: 'event.bribe', event_name: '行贿', outcome: 'declined' }],
        },
      },
    });
    expect(declinedSample.decisions[0]).toBe('事件【行贿】：已婉拒');
    for (const ev of reportDto.eventLog) {
      expect(ev.tag, `Event tag leaked code token: ${ev.tag}`).not.toMatch(codeTokenRegex);
      expect(ev.text, `Event text leaked code token: ${ev.text}`).not.toMatch(codeTokenRegex);
    }
    for (const fm of reportDto.factionMoves) {
      expect(fm.factionName).not.toMatch(codeTokenRegex);
      expect(fm.summary, `Faction move leaked code token: ${fm.summary}`).not.toMatch(codeTokenRegex);
    }

    const tutDto = adaptTutorialOverlay({ stepIndex: 0 });
    expect(tutDto.totalSteps).toBe(27);
    expect(tutDto.stepIndex).toBe(1);
  });

  it('persists, restores, exports, and imports GameSession saves and toggles locale', () => {
    const session = createSession();
    submit(session, {
      type: CommandIds.CREATE_NEW_RUN,
      lineage_id: 'lineage.fallen',
      faction_id: 'jiulv',
      seed: 42,
    });
    submit(session, { type: CommandIds.BEGIN_FIRST_MONTH });

    expect(hasStoredSave()).toBe(false);
    const saved = saveSessionToStorage(session);
    expect(saved.ok).toBe(true);
    expect(hasStoredSave()).toBe(true);

    const mainMenuDto = adaptMainMenu();
    expect(mainMenuDto.hasSave).toBe(true);
    expect(mainMenuDto.saveSummary).toContain('旧律山门');

    const exportedJson = exportSessionSaveJson(session);
    expect(exportedJson).not.toBeNull();

    const restoredSession = createSession();
    const restored = restoreSessionFromStorage(restoredSession);
    expect(restored.ok).toBe(true);
    expect(restoredSession.getRunState()?.lineageId).toBe('lineage.fallen');

    clearStoredSave();
    expect(hasStoredSave()).toBe(false);

    const importedSession = createSession();
    const imported = importSessionSaveJson(importedSession, exportedJson!);
    expect(imported.ok).toBe(true);
    expect(hasStoredSave()).toBe(true);

    expect(toggleAppLocale()).toBe('en');
    const enPause = adaptPauseMenu({ month: 1 });
    expect(enPause.locale).toBe('en');
  });

  it('degrades gracefully when window.localStorage throws SecurityError under strict file://', () => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        get localStorage() {
          throw new DOMException('Blocked localStorage under file://', 'SecurityError');
        },
      },
      configurable: true,
      writable: true,
    });

    const session = createSession();
    submit(session, {
      type: CommandIds.CREATE_NEW_RUN,
      lineage_id: 'lineage.noble',
      faction_id: 'yiti',
      seed: 7,
    });

    expect(() => adaptMainMenu()).not.toThrow();
    expect(hasStoredSave()).toBe(false);
    expect(saveSessionToStorage(session).ok).toBe(true);
    expect(hasStoredSave()).toBe(true);
    expect(adaptMainMenu().hasSave).toBe(true);
    expect(() => adaptPauseMenu({ month: 1 })).not.toThrow();
    clearStoredSave();
    expect(hasStoredSave()).toBe(false);
  });
});
