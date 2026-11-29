import { create } from 'zustand';
import {
  type CommandResult,
  EventLogView,
  FactionView,
  type GameSession,
  HandView,
  LineageCatalogView,
  LocationView,
  MapView,
  MonthView,
  RulesView,
  ViewRequest,
  createSession,
} from '../../core';
import { loadRun, saveRun } from '../../platform/save';
import { loadSettings, saveSettings } from '../../platform/settings';
import { loadRunFromSlot, saveRunToSlot } from '../../platform/save';
import { setBgmVolume, setSfxVolume, getAudioSettings } from '../../platform/audio';
import type { ToastItem } from '../components/useToast';
import type { UiIntent } from '../screens/types';
import { type AnimationEvent, extractAnimationEvents } from './anim_events';
import { formatCommandError, routeUiIntent } from './intent_router';
import {
  type PageRouterState,
  createInitialRouterState,
  resolveEscapeTransition,
  resolvePageForRestoredPhase,
} from './page_controller';

const FACTION_IDS = ['yiti', 'jiulv', 'data_sanctum', 'nantianmen'] as const;

export interface RawSessionViews {
  revision: number;
  hasRun: boolean;
  map: Record<string, unknown>;
  hand: Record<string, unknown>[];
  rules: Record<string, number>;
  factions: Record<string, Record<string, unknown>>;
  location: Record<string, unknown>;
  month: Record<string, unknown>;
  eventLog: Record<string, unknown>[];
  lineages: { entries: unknown[] };
}

function collectRawViews(
  session: GameSession,
  selectedLocationId: string,
): RawSessionViews {
  const hasRun = session.getRunState() !== null;
  const mapView = session.view(ViewRequest.MAP);
  const handView = session.view(ViewRequest.HAND);
  const rulesView = session.view(ViewRequest.RULES);
  const lineagesView = session.view(ViewRequest.LINEAGES);

  const mapData = mapView instanceof MapView ? mapView.toViewData() : {};
  const handData = handView instanceof HandView ? (handView.toViewData() as Record<string, unknown>[]) : [];
  const rulesData = rulesView instanceof RulesView ? rulesView.toDictionary() : {};
  const lineagesData =
    lineagesView instanceof LineageCatalogView ? lineagesView.toDictionary() : { entries: [] };

  const factions: Record<string, Record<string, unknown>> = {};
  for (const factionId of FACTION_IDS) {
    const fView = session.view(ViewRequest.FACTION, { factionId });
    factions[factionId] = fView instanceof FactionView ? fView.toViewData() : { unlocked: false };
  }

  const locView = session.view(ViewRequest.LOCATION, { locationId: selectedLocationId });
  const locData = locView instanceof LocationView ? locView.toViewData() : {};
  const monthView = session.view(ViewRequest.MONTH);
  const monthData = monthView instanceof MonthView ? monthView.toViewData() : {};
  const logView = session.view(ViewRequest.EVENT_LOG);
  const logData = logView instanceof EventLogView ? (logView.toViewData() as Record<string, unknown>[]) : [];

  return {
    revision: session.getRunState()?.revision ?? 0,
    hasRun,
    map: mapData,
    hand: handData,
    rules: rulesData,
    factions,
    location: locData,
    month: monthData,
    eventLog: logData,
    lineages: lineagesData,
  };
}

export interface GameStoreState {
  session: GameSession;
  locale: 'zh' | 'en';
  router: PageRouterState;
  views: RawSessionViews;
  animQueue: AnimationEvent[];
  inputLocked: boolean;
  toasts: ToastItem[];
  lastCommandResult: CommandResult | null;
  lastSavedAt: string;
  musicOn: boolean;
  sfxOn: boolean;
  musicVolume: number;
  sfxVolume: number;
  importSaveModalOpen: boolean;

  dispatch: (intent: UiIntent) => void;
  handleEscape: () => void;
  refreshViews: () => void;
  drainAnimEvents: () => void;
  setInputLocked: (locked: boolean) => void;
  pushToast: (message: string, tone?: 'default' | 'danger') => void;
  dismissToast: (id: number) => void;
  exportSaveJson: () => string | null;
  importSaveJson: (rawJson: string) => boolean;
  setImportSaveModalOpen: (open: boolean) => void;
  setAudioFlags: (musicOn: boolean, sfxOn: boolean) => void;
}

let nextToastId = 1;

function safeLoadRun() {
  if (typeof window === 'undefined') return null;
  try {
    return loadRun();
  } catch {
    return null;
  }
}

function createInitialStoreState(): {
  session: GameSession;
  locale: 'zh' | 'en';
  router: PageRouterState;
  views: RawSessionViews;
  lastSavedAt: string;
} {
  const settings = loadSettings();
  const locale: 'zh' | 'en' = settings.locale === 'en' ? 'en' : 'zh';
  const session = createSession();
  const router = createInitialRouterState();
  const views = collectRawViews(session, router.selectedLocationId);
  const saved = safeLoadRun();
  return {
    session,
    locale,
    router,
    views,
    lastSavedAt: saved?.saved_at ?? '',
  };
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const initial = createInitialStoreState();
  const settings = loadSettings();
  const audio = getAudioSettings();
  const initialAudio = {
    musicVolume: typeof settings.musicVolume === 'number' ? settings.musicVolume : audio.bgm,
    sfxVolume: typeof settings.sfxVolume === 'number' ? settings.sfxVolume : audio.sfx,
  };
  setBgmVolume(initialAudio.musicVolume);
  setSfxVolume(initialAudio.sfxVolume);

  return {
    session: initial.session,
    locale: initial.locale,
    router: initial.router,
    views: initial.views,
    animQueue: [],
    inputLocked: false,
    toasts: [],
    lastCommandResult: null,
    lastSavedAt: initial.lastSavedAt,
    musicOn: true,
    sfxOn: true,
    musicVolume: initialAudio.musicVolume,
    sfxVolume: initialAudio.sfxVolume,
    importSaveModalOpen: false,

    refreshViews: () => {
      const { session, router } = get();
      const saved = safeLoadRun();
      set({
        views: collectRawViews(session, router.selectedLocationId),
        ...(saved ? { lastSavedAt: saved.saved_at } : {}),
      });
    },

    drainAnimEvents: () => {
      set({ animQueue: [], inputLocked: false });
    },

    setInputLocked: (locked: boolean) => {
      set({ inputLocked: locked });
    },

    pushToast: (message: string, tone: 'default' | 'danger' = 'default') => {
      const id = nextToastId++;
      set((s) => ({
        toasts: [...s.toasts.slice(-3), { id, message, tone }],
      }));
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          get().dismissToast(id);
        }, 2600);
      }
    },

    dismissToast: (id: number) => {
      set((s) => ({
        toasts: s.toasts.filter((item) => item.id !== id),
      }));
    },

    exportSaveJson: () => {
      const { session, pushToast } = get();
      const payload = session.exportSavePayload();
      if (!payload) {
        pushToast('当前尚无运行中的对局可导出', 'danger');
        return null;
      }
      const envelope =
        typeof window !== 'undefined'
          ? saveRun(payload)
          : { ...payload, version: 1 as const, saved_at: new Date().toISOString() };
      set({ lastSavedAt: envelope.saved_at });
      const jsonText = JSON.stringify(envelope, null, 2);
      if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
        try {
          const blob = new Blob([jsonText], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `myriad-ruin-m${envelope.month}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        } catch {
          // Ignore download failures in headless/restricted environments
        }
      }
      pushToast(`已保存并导出第 ${envelope.month} 月存档`);
      return jsonText;
    },

    importSaveJson: (rawJson: string) => {
      const { session, router, pushToast } = get();
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        const runStateRaw =
          typeof parsed.run_state === 'object' && parsed.run_state !== null
            ? (parsed.run_state as Record<string, unknown>)
            : parsed;
        const result = session.restoreFromRunState(runStateRaw);
        if (!result.ok) {
          pushToast(formatCommandError(result, '导入存档失败'), 'danger');
          return false;
        }
        const savedPayload = session.exportSavePayload();
        if (savedPayload && typeof window !== 'undefined') {
          const env = saveRun(savedPayload);
          set({ lastSavedAt: env.saved_at });
        }
        const state = session.getRunState();
        const nextPage = state
          ? resolvePageForRestoredPhase(state.phase, state.isRunEnded())
          : 'GameMap';
        set({
          router: {
            ...router,
            currentPage: nextPage,
            pauseOpen: false,
            tutorialActive: false,
            confirmPending: null,
          },
          views: collectRawViews(session, router.selectedLocationId),
          importSaveModalOpen: false,
        });
        pushToast('存档导入成功');
        return true;
      } catch {
        pushToast('存档 JSON 格式无效', 'danger');
        return false;
      }
    },

    setImportSaveModalOpen: (open: boolean) => {
      set({ importSaveModalOpen: open });
    },

    setAudioFlags: (musicOn: boolean, sfxOn: boolean) => {
      set({ musicOn, sfxOn });
    },

    handleEscape: () => {
      const { router, inputLocked } = get();
      if (inputLocked) return;
      const patch = resolveEscapeTransition(router);
      if (patch) {
        set((s) => ({
          router: { ...s.router, ...patch },
        }));
      }
    },

    dispatch: (intent: UiIntent) => {
      const state = get();

      // 音量 / 存读档：直接在 store 层落地，不走路由
      if (intent.type === 'set_music_volume' || intent.type === 'set_sfx_volume') {
        const value = Math.max(0, Math.min(1, intent.value));
        if (intent.type === 'set_music_volume') {
          setBgmVolume(value);
          set({ musicVolume: value });
        } else {
          setSfxVolume(value);
          set({ sfxVolume: value });
        }
        const settings = loadSettings();
        saveSettings({
          locale: settings.locale,
          musicVolume: intent.type === 'set_music_volume' ? value : get().musicVolume,
          sfxVolume: intent.type === 'set_sfx_volume' ? value : get().sfxVolume,
        });
        return;
      }

      if (intent.type === 'save_to_slot') {
        const payload = state.session.exportSavePayload();
        if (!payload) {
          state.pushToast('当前还没有进行中的对局', 'danger');
          return;
        }
        saveRunToSlot(intent.slot, payload);
        state.pushToast(`已存入第 ${intent.slot} 槽`);
        set({ lastSavedAt: new Date().toISOString() });
        return;
      }

      if (intent.type === 'load_from_slot') {
        const env = loadRunFromSlot(intent.slot);
        if (!env) {
          state.pushToast('这个槽是空的', 'danger');
          return;
        }
        const result = state.session.restoreFromRunState(env.run_state);
        if (!result.ok) {
          state.pushToast('读档失败：存档结构不兼容', 'danger');
          return;
        }
        const restoredViews = collectRawViews(state.session, state.router.selectedLocationId);
        set({
          views: restoredViews,
          router: { ...state.router, currentPage: 'GameMap', pauseOpen: false },
        });
        // 读档后立刻落盘，避免刷新页面回退到读档前的进度
        const payload = state.session.exportSavePayload();
        if (payload) saveRun(payload);
        state.pushToast(`已读第 ${intent.slot} 槽`);
        return;
      }
      if (state.inputLocked && intent.type !== 'resume_requested') {
        return;
      }

      const queuedAnims: AnimationEvent[] = [];
      let latestResult: CommandResult | null = state.lastCommandResult;

      routeUiIntent(intent, {
        session: state.session,
        router: get().router,
        setRouter: (patch) => {
          set((s) => ({
            router: { ...s.router, ...patch },
          }));
        },
        pushToast: state.pushToast,
        setLocale: (locale) => {
          set({ locale });
        },
        onSaveExport: () => {
          get().exportSaveJson();
        },
        onSaveImportRequest: () => {
          set({ importSaveModalOpen: true });
        },
        recordCommandResult: (result, prevMap, extra) => {
          latestResult = result;
          const nextMapView =
            state.session.getRunState() !== null
              ? state.session.view(ViewRequest.MAP)
              : null;
          const nextMap = nextMapView instanceof MapView ? nextMapView : null;
          const rulesView = state.session.view(ViewRequest.RULES);
          const exposureMax =
            rulesView instanceof RulesView
              ? rulesView.toDictionary().exposure_danger_threshold
              : undefined;
          const extracted = extractAnimationEvents(result, prevMap, nextMap, {
            ...extra,
            ...(exposureMax !== undefined ? { exposureMax } : {}),
          });
          if (extracted.length > 0) {
            queuedAnims.push(...extracted);
          }
        },
      });

      const updated = get();
      const saved = safeLoadRun();
      set({
        views: collectRawViews(updated.session, updated.router.selectedLocationId),
        lastCommandResult: latestResult,
        ...(saved ? { lastSavedAt: saved.saved_at } : {}),
        ...(queuedAnims.length > 0
          ? { animQueue: [...updated.animQueue, ...queuedAnims] }
          : {}),
      });
    },
  };
});
