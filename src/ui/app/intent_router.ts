import {
  CardErrorCodes,
  CardSystem,
  CommandIds,
  type CommandResult,
  FactionView,
  type GameSession,
  LocationView,
  MapView,
  MonthView,
  ViewRequest,
  errorMessageKey,
} from '../../core';
import { gameData } from '../../data';
import { hasTranslationKey, t } from '../../i18n';
import { loadRun, saveRun } from '../../platform/save';
import { loadSettings, saveSettings, toggleLocaleSetting } from '../../platform/settings';
import type { UiIntent } from '../screens/types';
import {
  type ConfirmPendingState,
  DEFAULT_FACTION_ID,
  DEFAULT_INSERT_BAND,
  DEFAULT_LOCATION_ID,
  type PageId,
  type PageRouterState,
  createInitialRouterState,
  evaluateTutorialStepAdvance,
  normalizePageId,
  resolvePageForRestoredPhase,
} from './page_controller';

const RIVAL_FACTION: Record<string, string> = {
  yiti: 'jiulv',
  jiulv: 'yiti',
  data_sanctum: 'nantianmen',
  nantianmen: 'data_sanctum',
};

const HOME_TRAINING_MAP: Record<string, string> = {
  physique: 'exercise',
  intelligence: 'read',
  immortal_art: 'meditate',
  reputation: 'socialize',
};

const ERROR_MESSAGES_ZH: Record<string, string> = {
  [CardErrorCodes.RUN_NOT_STARTED]: '尚未开局，请先择定家世入局。',
  [CardErrorCodes.RUN_ENDED]: '本局已终局，请再开新局或退回主界面。',
  [CardErrorCodes.WRONG_PHASE]: '当前阶段无法执行此操作。',
  [CardErrorCodes.ACTION_BUDGET_EXHAUSTED]: '本月行动余量已耗尽。',
  [CardErrorCodes.NOT_ENOUGH_ACTION_CARDS]: '手牌中缺少可用的行动牌。',
  [CardErrorCodes.NOT_ENOUGH_MONEY]: '银钱不足，无法支付所需费用。',
  [CardErrorCodes.NOT_ENOUGH_CONTACTS]: '所需人脉或见证不足。',
  [CardErrorCodes.HAND_CARD_NOT_FOUND]: '手牌中缺少符合条件的卡牌。',
  [CardErrorCodes.CARD_NOT_FOUND]: '未找到指定的卡牌实例。',
  [CardErrorCodes.NOT_IN_HAND]: '所选卡牌已不在手牌中。',
  [CardErrorCodes.CARD_NOT_ALLOWED]: '该目标不接受此类卡牌。',
  [CardErrorCodes.CARD_USE_LIMIT_REACHED]: '该卡牌本月或本局使用次数已达上限。',
  [CardErrorCodes.HAND_LIMIT_REACHED]: '手牌数量已达上限。',
  [CardErrorCodes.CARD_DESTROYED]: '该卡牌已销毁，无法使用。',
  [CardErrorCodes.TARGET_LOCKED]: '该目标已被锁定，无法重复置入。',
  [CardErrorCodes.TARGET_HIDDEN]: '该势力尚在视野之外，请先打听解锁。',
  [CardErrorCodes.TARGET_NOT_FOUND]: '未找到指定目标或槽位。',
  [CardErrorCodes.TARGET_FULL]: '目标槽位已满，无法继续置入。',
  [CardErrorCodes.LOCATION_CLOSED]: '该地点本月暂未开放。',
  [CardErrorCodes.SLOT_OCCUPIED]: '该槽位本月已有置入记录。',
  [CardErrorCodes.DARK_INSERT_TOO_EARLY]: '第 4 月起方可植入暗牌。',
  [CardErrorCodes.DARK_LIMIT_REACHED]: '本月暗牌植入次数已达上限。',
  [CardErrorCodes.INVALID_POSITION]: '所选植入深度不可用。',
  [CardErrorCodes.FACTION_DECK_COLLAPSED]: '该势力已崩解，无法继续写入。',
  [CardErrorCodes.DUPLICATE_INSERT]: '该势力队列中已有待爆暗牌，不可重复塞入。',
  [CardErrorCodes.EVENT_DARK_ALREADY_INSERTED]: '该事件已塞入暗牌，不可重复压制。',
  [CardErrorCodes.INTERVENTION_UNAVAILABLE]: '当前无法对该势力明牌施加干预。',
  [CardErrorCodes.MEDITATION_ALREADY_USED]: '静修每局仅可使用一次，或本月已用尽。',
  [CardErrorCodes.MEDITATION_REQUIRES_FULL_MONTH]: '静修需保留整月行动预算方可使用。',
  [CardErrorCodes.WHITEWASH_LIMIT_REACHED]: '本月洗白次数已达上限。',
  [CardErrorCodes.REQUIREMENT_NOT_MET]: '前置条件尚未满足。',
  [CardErrorCodes.RANK_REQUIREMENT_NOT_MET]: '阶位条件未满足。',
  [CardErrorCodes.INTEREST_NOT_ACTIVE]: '当前并无待缴债息。',
  [CardErrorCodes.SANCTUM_NOT_NAMED]: '尚未被天听点名，无需挪号延限。',
  [CardErrorCodes.SANCTUM_NOT_ACTIVE]: '数据圣所契约尚未激活。',
  [CardErrorCodes.SANCTUM_CONTRACT_LOCKED]: '数据圣所契约已被锁定。',
  [CardErrorCodes.SANCTUM_ALREADY_ACTIVE]: '数据圣所契约已激活，无需重复开启。',
  [CardErrorCodes.SUPPRESS_POLLUTION_TOO_HIGH]: '当前污染过高或本回合无法继续压制。',
  [CardErrorCodes.CONTACT_INSERT_LOCKED]: '人脉渠道已锁定，暂无法写入。',
  [CardErrorCodes.NON_ATTACK_ALREADY_DECLARED]: '已发动过「非攻」，不可重复提交。',
  [CardErrorCodes.NON_ATTACK_TARGET_UNAVAILABLE]: '「非攻」目标条件尚未满足。',
  [CardErrorCodes.NON_ATTACK_INVESTMENT_INVALID]: '「非攻」投入参数无效。',
  [CardErrorCodes.RETIREMENT_EVIDENCE_NOT_MET]: '证据链尚不满 6 条，还不能申请退休。',
  [CardErrorCodes.RETIREMENT_ALREADY_REQUESTED]: '已提交过退休申请，正在结算中。',
  [CardErrorCodes.FACTION_DECK_EMPTY]: '势力牌库已无可用条目。',
  [CardErrorCodes.MONTH_EVENT_NOT_PENDING]: '当前并无待处理的月末事件。',
  [CardErrorCodes.INVALID_RESPONSE]: '当前不可选择此事件应对项。',
  [CardErrorCodes.CONTENT_NOT_LOADED]: '游戏配置尚未加载完成。',
  [CardErrorCodes.LINEAGE_NOT_FOUND]: '未找到指定的家世档案。',
  [CardErrorCodes.COMMAND_IN_PROGRESS]: '上一条操作正在结算，请稍候。',
  [CardErrorCodes.UNKNOWN_COMMAND]: '暂不支持该操作指令。',
};

export function formatCommandError(result: CommandResult | null, fallbackLabel = '操作失败'): string {
  const label = t(fallbackLabel);
  if (!result) {
    return t('%s，请稍后重试。', label);
  }
  const key = errorMessageKey(result.code);
  if (hasTranslationKey(key)) {
    return t(key);
  }
  const mapped = ERROR_MESSAGES_ZH[result.code];
  if (mapped) {
    return t(mapped);
  }
  return label;
}

export interface IntentDispatchContext {
  session: GameSession;
  router: PageRouterState;
  setRouter: (patch: Partial<PageRouterState>) => void;
  pushToast: (message: string, tone?: 'default' | 'danger') => void;
  setLocale: (locale: 'zh' | 'en') => void;
  onSaveExport?: () => void;
  onSaveImportRequest?: () => void;
  recordCommandResult: (result: CommandResult | null, prevMap: MapView | null, extra?: {
    band?: 'top' | 'middle' | 'bottom';
    cardTitle?: string;
  }) => void;
}

function readMapView(session: GameSession): MapView | null {
  if (!session.getRunState()) return null;
  const v = session.view(ViewRequest.MAP);
  return v instanceof MapView ? v : null;
}

function persistCurrentRun(session: GameSession): string | null {
  if (typeof window === 'undefined') return null;
  const payload = session.exportSavePayload();
  if (!payload) return null;
  try {
    const saved = saveRun(payload);
    return saved.saved_at;
  } catch {
    return null;
  }
}

function isFactionUnlocked(session: GameSession, factionId: string): boolean {
  const mapView = readMapView(session);
  if (!mapView) return false;
  const data = mapView.toViewData();
  const factions = Array.isArray(data.factions) ? data.factions : [];
  return factions.some(
    (f) =>
      typeof f === 'object' &&
      f !== null &&
      (f as Record<string, unknown>).faction_id === factionId &&
      Boolean((f as Record<string, unknown>).unlocked),
  );
}

function findFirstHandCardOfType(session: GameSession, cardType: 'action' | 'dark'): string {
  const handView = session.view(ViewRequest.HAND);
  const items = handView.toViewData();
  if (!Array.isArray(items)) return '';
  for (const item of items) {
    if (
      typeof item === 'object' &&
      item !== null &&
      String((item as Record<string, unknown>).type ?? '') === cardType
    ) {
      return String((item as Record<string, unknown>).instance_id ?? '');
    }
  }
  return '';
}

function isHandCardOfType(
  session: GameSession,
  instanceId: string,
  cardType: 'action' | 'dark',
): boolean {
  if (!instanceId) return false;
  const handView = session.view(ViewRequest.HAND);
  const items = handView.toViewData();
  if (!Array.isArray(items)) return false;
  return items.some(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      String((item as Record<string, unknown>).instance_id ?? '') === instanceId &&
      String((item as Record<string, unknown>).type ?? '') === cardType,
  );
}

function submitAndRecord(
  ctx: IntentDispatchContext,
  command: Record<string, unknown>,
  extra?: { band?: 'top' | 'middle' | 'bottom'; cardTitle?: string },
): CommandResult {
  const prevMap = readMapView(ctx.session);
  const result = ctx.session.submit(command);
  ctx.recordCommandResult(result, prevMap, extra);
  return result;
}

function runFactionActionCommand(
  ctx: IntentDispatchContext,
  command: Record<string, unknown>,
  label: string,
  successPage: PageId = 'FactionDetail',
): CommandResult {
  const result = submitAndRecord(ctx, command);
  if (!result.ok) {
    ctx.pushToast(formatCommandError(result, label), 'danger');
  } else {
    persistCurrentRun(ctx.session);
    ctx.setRouter({ currentPage: successPage });
  }
  return result;
}

export function routeUiIntent(intent: UiIntent, ctx: IntentDispatchContext): void {
  const { session, router } = ctx;

  const startRunWithLineage = (lineageId: string, factionId: string): void => {
    const prevMap = readMapView(session);
    const startRes = session.startNewRun(
      lineageId,
      CardSystem.DEFAULT_ROOT_SEED,
      factionId || DEFAULT_FACTION_ID,
    );
    if (!startRes.ok) {
      ctx.pushToast(formatCommandError(startRes, '开局失败'), 'danger');
      return;
    }
    ctx.recordCommandResult(startRes, prevMap);
    const firstMonth = submitAndRecord(ctx, { type: CommandIds.BEGIN_FIRST_MONTH });
    if (!firstMonth.ok) {
      ctx.pushToast(formatCommandError(firstMonth, '首月开始失败'), 'danger');
      return;
    }
    persistCurrentRun(session);
    ctx.setRouter({
      currentPage: 'GameMap',
      selectedLineageId: lineageId,
      selectedFactionId: factionId || DEFAULT_FACTION_ID,
      selectedLocationId: DEFAULT_LOCATION_ID,
      selectedCardInstanceId: null,
      confirmPending: null,
      pauseOpen: false,
      tutorialActive: false,
      tutorialPromptOpen: !loadSettings().tutorialDismissed,
      openingPhase: 'prelude',
      openingPage: 0,
      pendingLineageId: '',
      pendingFactionId: '',
    });
  };

  switch (intent.type) {
    case 'new_run': {
      const fresh = createInitialRouterState();
      ctx.setRouter({
        ...fresh,
        currentPage: 'Opening',
        openingPage: 0,
      });
      return;
    }

    case 'open_settings': {
      ctx.setRouter({ currentPage: 'Settings', overlayReturnPage: router.currentPage, pauseOpen: false });
      return;
    }

    case 'open_items': {
      ctx.setRouter({ currentPage: 'Items', overlayReturnPage: router.currentPage, pauseOpen: false });
      return;
    }

    case 'open_saveload': {
      ctx.setRouter({ currentPage: 'SaveLoad', overlayReturnPage: router.currentPage, pauseOpen: false });
      return;
    }

    case 'close_overlay': {
      ctx.setRouter({ currentPage: router.overlayReturnPage, pauseOpen: true });
      return;
    }

    case 'opening_next': {
      const perPage = 4;
      const phase = router.openingPhase;
      const lines =
        phase === 'lineage'
          ? (gameData.openingVn.lineages[router.pendingLineageId] ?? [])
          : phase === 'closing'
            ? gameData.openingVn.closing
            : gameData.openingVn.prelude;
      const total = Math.max(1, Math.ceil(lines.length / perPage));
      const next = router.openingPage + 1;
      if (next < total) {
        ctx.setRouter({ openingPage: next });
        return;
      }
      if (phase === 'prelude') {
        ctx.setRouter({ currentPage: 'LineageSelect', openingPage: 0 });
        return;
      }
      if (phase === 'lineage') {
        ctx.setRouter({ openingPhase: 'closing', openingPage: 0 });
        return;
      }
      // closing 播完 → 真正开局
      startRunWithLineage(router.pendingLineageId, router.pendingFactionId);
      return;
    }

    case 'continue_run': {
      const saved = typeof window !== 'undefined' ? loadRun() : null;
      if (!saved) {
        ctx.pushToast(t('暂无可用本地存档'), 'danger');
        return;
      }
      const restored = session.restoreFromRunState(saved.run_state);
      if (!restored.ok) {
        ctx.pushToast(formatCommandError(restored, '读取存档失败'), 'danger');
        return;
      }
      const runState = session.getRunState();
      const targetPage = runState
        ? resolvePageForRestoredPhase(runState.phase, runState.isRunEnded())
        : 'GameMap';
      ctx.setRouter({
        currentPage: targetPage,
        selectedLineageId: saved.lineage_id || router.selectedLineageId,
        selectedFactionId: saved.faction_id || DEFAULT_FACTION_ID,
        selectedLocationId: DEFAULT_LOCATION_ID,
        confirmPending: null,
        pauseOpen: false,
        tutorialActive: false,
      });
      ctx.pushToast(t('已载入第 {n} 月存档').replace('{n}', String(saved.month)));
      return;
    }

    case 'tutorial_start': {
      const tut = gameData.firstRunTutorial;
      const startRes = session.startNewRun(tut.lineage_id, tut.seed, DEFAULT_FACTION_ID);
      if (!startRes.ok) {
        ctx.pushToast(formatCommandError(startRes, '教学局开局失败'), 'danger');
        return;
      }
      const firstMonth = submitAndRecord(ctx, { type: CommandIds.BEGIN_FIRST_MONTH });
      if (!firstMonth.ok) {
        ctx.pushToast(formatCommandError(firstMonth, '首月初始化失败'), 'danger');
        return;
      }
      ctx.setRouter({
        currentPage: 'GameMap',
        selectedLineageId: tut.lineage_id,
        selectedFactionId: DEFAULT_FACTION_ID,
        selectedLocationId: DEFAULT_LOCATION_ID,
        selectedCardInstanceId: null,
        confirmPending: null,
        pauseOpen: false,
        tutorialActive: !loadSettings().tutorialDismissed,
        tutorialStepIndex: 0,
      });
      return;
    }

    case 'toggle_locale': {
      const nextLocale = typeof window !== 'undefined' ? toggleLocaleSetting() : 'zh_CN';
      ctx.setLocale(nextLocale === 'en' ? 'en' : 'zh');
      return;
    }

    case 'quit': {
      ctx.setRouter({ pauseOpen: false, currentPage: 'MainMenu' });
      ctx.pushToast(t('网页版已退回主界面'));
      return;
    }

    case 'lineage_select': {
      if (!intent.lineageId) {
        ctx.pushToast(t('请选择一个家世档案后再入局'), 'danger');
        return;
      }
      const factionId = intent.factionId || DEFAULT_FACTION_ID;
      const lineageLines = gameData.openingVn.lineages[intent.lineageId] ?? [];
      if (lineageLines.length > 0) {
        // 先播该家世的四段 VN，再进收束
        ctx.setRouter({
          currentPage: 'Opening',
          openingPhase: 'lineage',
          openingPage: 0,
          pendingLineageId: intent.lineageId,
          pendingFactionId: factionId,
        });
        return;
      }
      startRunWithLineage(intent.lineageId, factionId);
      return;
    }

    case 'navigate': {
      const targetPage = normalizePageId(intent.page);
      const nextTutStep = router.tutorialActive
        ? evaluateTutorialStepAdvance(router.tutorialStepIndex, {
            kind: 'page',
            page: targetPage,
          })
        : null;
      ctx.setRouter({
        currentPage: targetPage,
        ...(nextTutStep !== null ? { tutorialStepIndex: nextTutStep } : {}),
      });
      return;
    }

    case 'sect_tournament': {
      // 宗门大比（青段 · 旧律山门）：开始 / 打一段 / 贿赂 / 举报 / 拖 / 塞暗牌
      submitAndRecord(ctx, {
        type: CommandIds.SECT_TOURNAMENT,
        action: intent.action,
        tiers: intent.tiers ?? 1,
      });
      return;
    }

    case 'return_to_main_menu': {
      ctx.setRouter({
        currentPage: 'MainMenu',
        confirmPending: null,
        confirmReturnPage: 'GameMap',
        selectedCardInstanceId: null,
        pauseOpen: false,
        tutorialActive: false,
      });
      return;
    }

    case 'open_location': {
      const locView = session.view(ViewRequest.LOCATION, { locationId: intent.locationId });
      if (locView instanceof LocationView && !locView.toViewData().unlocked) {
        ctx.pushToast(t('该地点尚未解锁（需累积线索）'), 'danger');
        return;
      }
      const nextTutStep = router.tutorialActive
        ? evaluateTutorialStepAdvance(router.tutorialStepIndex, {
            kind: 'location_open',
            locationId: intent.locationId,
          })
        : null;
      ctx.setRouter({
        currentPage: 'LocationDetail',
        selectedLocationId: intent.locationId,
        ...(nextTutStep !== null ? { tutorialStepIndex: nextTutStep } : {}),
      });
      return;
    }

    case 'open_faction': {
      try {
        if (!window.localStorage.getItem('myriad.ruin.factionHintSeen')) {
          window.localStorage.setItem('myriad.ruin.factionHintSeen', '1');
          ctx.pushToast(t('凑满 3 条破绽，势力才会现形；现形后才能在它的牌堆里塞暗牌'));
        }
      } catch {
        /* 隐私模式忽略 */
      }
      if (!isFactionUnlocked(session, intent.factionId)) {
        ctx.pushToast(t('该势力尚未察觉其存在（需通过城内打听揭示）'), 'danger');
        return;
      }
      const nextFacTut = router.tutorialActive
        ? evaluateTutorialStepAdvance(router.tutorialStepIndex, { kind: 'faction_open' })
        : null;
      ctx.setRouter({
        ...(nextFacTut !== null ? { tutorialStepIndex: nextFacTut } : {}),
        currentPage: 'FactionDetail',
        selectedFactionId: intent.factionId,
      });
      return;
    }

    case 'open_person': {
      const factionId = intent.factionId || router.selectedFactionId;
      if (!isFactionUnlocked(session, factionId)) {
        ctx.pushToast(t('该势力尚未察觉其存在（需通过城内打听揭示）'), 'danger');
        return;
      }
      ctx.setRouter({
        currentPage: 'Person',
        selectedFactionId: factionId,
        selectedPersonId: intent.personId,
      });
      return;
    }

    case 'close_person': {
      ctx.setRouter({
        currentPage: 'FactionDetail',
        selectedPersonId: '',
      });
      return;
    }

    case 'open_dark_insert': {
      const factionId = intent.factionId || router.selectedFactionId;
      if (!isFactionUnlocked(session, factionId)) {
        ctx.pushToast(t('该势力尚未察觉其存在（需通过城内打听揭示）'), 'danger');
        return;
      }
      const factionView = session.view(ViewRequest.FACTION, { factionId });
      const factionData = factionView instanceof FactionView ? factionView.toViewData() : null;
      if (factionData?.collapsed) {
        ctx.pushToast(t('该势力已崩解，无法植入暗牌'), 'danger');
        return;
      }
      const rawBands = Array.isArray(factionData?.insert_bands) ? factionData.insert_bands : [];
      const normalizedBands = rawBands
        .map((b) => (b === 'mid' ? 'middle' : String(b)))
        .filter((b): b is 'top' | 'middle' | 'bottom' => b === 'top' || b === 'middle' || b === 'bottom');
      const nextBand = normalizedBands[0] ?? router.selectedDarkBand ?? DEFAULT_INSERT_BAND;
      ctx.setRouter({
        currentPage: 'DarkInsert',
        selectedFactionId: factionId,
        selectedDarkBand: nextBand,
      });
      return;
    }

    case 'dark_slot_select': {
      ctx.setRouter({ selectedDarkBand: intent.position });
      return;
    }

    case 'request_location_confirm': {
      if (!intent.cardInstanceId) {
        ctx.pushToast(t('请先选择一张行动牌再放入槽位'), 'danger');
        return;
      }
      const result = submitAndRecord(ctx, {
        type: CommandIds.COMMIT_LOCATION_ACTION,
        location_id: intent.locationId || router.selectedLocationId,
        slot_index: intent.slotIndex,
        card_instance_id: intent.cardInstanceId,
      });
      if (!result.ok) {
        ctx.pushToast(formatCommandError(result, '地点落子失败'), 'danger');
        return;
      }
      persistCurrentRun(session);
      const nextTutStep = router.tutorialActive
        ? evaluateTutorialStepAdvance(router.tutorialStepIndex, {
            kind: 'location_slot_occupied',
            locationId: intent.locationId || router.selectedLocationId,
            slotIndex: intent.slotIndex,
          })
        : null;
      ctx.setRouter({
        currentPage: 'LocationDetail',
        ...(nextTutStep !== null ? { tutorialStepIndex: nextTutStep } : {}),
      });
      return;
    }

    case 'request_faction_confirm': {
      const factionId = intent.factionId || router.selectedFactionId;
      if (intent.cardInstanceId && !isHandCardOfType(session, intent.cardInstanceId, 'action')) {
        ctx.pushToast(t('明牌干预槽仅接受行动牌'), 'danger');
        return;
      }
      const cardId = intent.cardInstanceId || findFirstHandCardOfType(session, 'action');
      if (!cardId) {
        ctx.pushToast(t('手牌中没有可用于明牌干预的行动牌'), 'danger');
        return;
      }
      const pending: ConfirmPendingState = {
        kind: 'faction_intervention',
        returnPage: 'FactionDetail',
        title: '明牌干预 · 落印确认',
        kicker: 'CONFIRM // FACE-UP INTERVENTION',
        bodyLines: [
          `即将消耗 1 张行动牌，对【${factionId}】的本月明牌施加干预。`,
          '提交后将立即锁定该干涉方案，本回合不可撤销。',
        ],
        tone: 'default',
        sealText: '定',
        payload: {
          factionId,
          cardInstanceId: cardId,
          interventionId: 'default',
        },
      };
      ctx.setRouter({
        currentPage: 'ConfirmPanel',
        confirmReturnPage: 'FactionDetail',
        confirmPending: pending,
      });
      return;
    }

    case 'request_insert_confirm': {
      const factionId = intent.factionId || router.selectedFactionId;
      if (intent.cardInstanceId && !isHandCardOfType(session, intent.cardInstanceId, 'dark')) {
        ctx.pushToast(t('暗牌植入槽仅接受暗牌'), 'danger');
        return;
      }
      const cardId = intent.cardInstanceId || findFirstHandCardOfType(session, 'dark');
      if (!cardId) {
        ctx.pushToast(t('请先选择一张暗牌再进行植入'), 'danger');
        return;
      }
      const band = intent.position || router.selectedDarkBand || DEFAULT_INSERT_BAND;
      const pending: ConfirmPendingState = {
        kind: 'dark_insert',
        returnPage: 'DarkInsert',
        title: '暗牌植入 · 落印确认',
        kicker: 'CONFIRM // HIGH RISK DARK INSERTION',
        bodyLines: [
          `目标势力：${factionId} ｜ 植入深度：${band.toUpperCase()}`,
          '无露馅概率判定，植入必成功；但理智 -1、侵蚀 +1，且暴露立即增加。',
        ],
        warningNote: '警告：植入后暗牌随势力抽牌引爆，属于不可逆行为。',
        tone: 'danger',
        sealText: '险',
        payload: {
          factionId,
          cardInstanceId: cardId,
          position: band,
        },
      };
      ctx.setRouter({
        currentPage: 'ConfirmPanel',
        confirmReturnPage: 'DarkInsert',
        confirmPending: pending,
      });
      return;
    }

    case 'confirm_submit': {
      const pending = router.confirmPending;
      if (!pending) {
        ctx.setRouter({ currentPage: router.confirmReturnPage });
        return;
      }
      if (pending.kind === 'faction_intervention') {
        const res = submitAndRecord(ctx, {
          type: CommandIds.LOCK_FACE_UP_INTERVENTION,
          faction_id: pending.payload.factionId,
          intervention_id: pending.payload.interventionId ?? 'default',
          card_instance_id: pending.payload.cardInstanceId,
        });
        if (!res.ok) {
          if (res.code === CardErrorCodes.TARGET_NOT_FOUND) {
            ctx.pushToast(t('它这个月还没翻出明牌——先用「维持视野」看它要做什么'), 'danger');
          } else if (res.code === CardErrorCodes.TARGET_LOCKED) {
            ctx.pushToast(t('这张明牌已经干预过了'), 'danger');
          } else {
            ctx.pushToast(formatCommandError(res, '明牌干预失败'), 'danger');
          }
        } else {
          persistCurrentRun(session);
          ctx.pushToast(t('明牌干预已锁定'));
        }
        ctx.setRouter({
          currentPage: pending.returnPage,
          confirmPending: null,
        });
        return;
      }

      const band = pending.payload.position ?? DEFAULT_INSERT_BAND;
      const res = submitAndRecord(
        ctx,
        {
          type: CommandIds.INSERT_DARK,
          faction_id: pending.payload.factionId,
          band,
          card_instance_id: pending.payload.cardInstanceId,
        },
        { band },
      );
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '暗牌植入失败'), 'danger');
      } else {
        persistCurrentRun(session);
        ctx.pushToast(t('暗牌已植入势力牌堆'));
      }
      const nextDarkTut =
        res.ok && router.tutorialActive
          ? evaluateTutorialStepAdvance(router.tutorialStepIndex, { kind: 'dark_inserted' })
          : null;
      ctx.setRouter({
        // 植入成功后回到势力页，而不是留在空的暗牌页
        currentPage: res.ok ? 'FactionDetail' : pending.returnPage,
        confirmPending: null,
        ...(nextDarkTut !== null ? { tutorialStepIndex: nextDarkTut } : {}),
      });
      return;
    }

    case 'cancel_confirm': {
      ctx.setRouter({
        currentPage: router.confirmReturnPage,
        confirmPending: null,
      });
      return;
    }

    case 'commit_meditation': {
      const res = submitAndRecord(ctx, { type: CommandIds.COMMIT_MEDITATION });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '静修失败'), 'danger');
      } else {
        persistCurrentRun(session);
        ctx.pushToast(t('静修完成：暴露下降，理智恢复'));
      }
      ctx.setRouter({ currentPage: 'LocationDetail' });
      return;
    }

    case 'whitewash_exposure': {
      const res = submitAndRecord(ctx, { type: CommandIds.WHITEWASH_EXPOSURE });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '洗白失败'), 'danger');
      } else {
        persistCurrentRun(session);
        ctx.pushToast(t('已打点疏通，暴露下降'));
      }
      ctx.setRouter({ currentPage: 'LocationDetail' });
      return;
    }

    case 'maintain_faction_vision': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.MAINTAIN_FACTION_VISION,
          faction_id: intent.factionId || router.selectedFactionId,
        },
        '维持视野',
      );
      return;
    }

    case 'suppress_pollution': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.SUPPRESS_POLLUTION,
          faction_id: intent.factionId || router.selectedFactionId,
        },
        '压制污染',
      );
      return;
    }

    case 'promote_rank': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.PROMOTE_RANK,
          faction_id: intent.factionId || router.selectedFactionId,
        },
        '阶梯升阶',
      );
      return;
    }

    case 'complete_rank_branch': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.COMPLETE_RANK_BRANCH,
          faction_id: intent.factionId || router.selectedFactionId,
          branch_id: intent.branchId,
        },
        '完成支线',
      );
      return;
    }

    case 'commit_faction_intel': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.COMMIT_FACTION_INTEL,
          faction_id: intent.factionId || router.selectedFactionId,
        },
        '势力打听',
      );
      return;
    }

    case 'assign_person_to_faction': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.ASSIGN_PERSON_TO_FACTION,
          faction_id: intent.factionId || router.selectedFactionId,
          card_instance_id: intent.personId,
        },
        '派驻人物',
      );
      return;
    }

    case 'advance_person_quest': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.ADVANCE_PERSON_QUEST,
          faction_id: intent.factionId || router.selectedFactionId,
          person_id: intent.personId,
          ...(intent.pathIndex !== undefined ? { path_index: intent.pathIndex } : {}),
        },
        '推进人物支线',
      );
      return;
    }

    case 'discard_hand_card': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.DISCARD_HAND_CARD,
          card_instance_id: intent.cardInstanceId,
        },
        '弃置手牌',
        'GameMap',
      );
      return;
    }

    case 'buy_pill': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.BUY_PILL,
          pill_id: intent.pillId ?? 'card.item.pill.calm',
        },
        '购买丹药',
      );
      return;
    }

    case 'spend_clue': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.SPEND_CLUE,
          mode: intent.mode ?? 'money',
          node_id: intent.nodeId ?? 'black_market',
        },
        '用线索',
      );
      return;
    }

    case 'cast_spell': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.CAST_SPELL,
          spell_id: intent.spellId,
          card_instance_id: intent.cardInstanceId,
        },
        '炼牌成术',
      );
      return;
    }

    case 'train_person': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.TRAIN_PERSON,
          person_instance_id: intent.personInstanceId,
          training_id: intent.trainingId,
          faction_id: router.selectedFactionId,
        },
        '训练人物',
      );
      return;
    }

    case 'substitute_person': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.SUBSTITUTE_PERSON,
          person_instance_id: intent.personInstanceId,
          target_id: intent.targetId,
        },
        '人物替身',
      );
      return;
    }

    case 'use_item': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.USE_ITEM,
          card_instance_id: intent.itemId || router.selectedCardInstanceId || '',
        },
        '使用道具',
        router.currentPage === 'Items' ? 'Items' : 'FactionDetail',
      );
      return;
    }

    case 'commit_home_training': {
      const trainingId = HOME_TRAINING_MAP[intent.attr] ?? intent.attr;
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.COMMIT_HOME_TRAINING,
          faction_id: router.selectedFactionId,
          training_id: trainingId,
        },
        '自宅修炼',
      );
      return;
    }

    case 'manage_industry': {
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.MANAGE_INDUSTRY,
          faction_id: intent.factionId || router.selectedFactionId,
          industry_id: 'industry.local',
        },
        '建立产业',
      );
      return;
    }

    case 'commit_faction_contest': {
      const attacker = intent.factionId || router.selectedFactionId;
      const target = intent.targetId || RIVAL_FACTION[attacker] || 'jiulv';
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.COMMIT_FACTION_CONTEST,
          attacker_faction_id: attacker,
          target_faction_id: target,
          mode: 'raid',
        },
        '势力交锋',
      );
      return;
    }

    case 'commit_faction_operation': {
      const attacker = intent.factionId || router.selectedFactionId;
      const target = RIVAL_FACTION[attacker] || 'nantianmen';
      runFactionActionCommand(
        ctx,
        {
          type: CommandIds.COMMIT_FACTION_OPERATION,
          attacker_faction_id: attacker,
          target_faction_id: target,
          operation_id: intent.opId,
        },
        '势力密谋',
      );
      return;
    }

    case 'activate_sanctum': {
      runFactionActionCommand(ctx, { type: CommandIds.ACTIVATE_SANCTUM }, '激活圣所契约');
      return;
    }

    case 'buy_witness': {
      runFactionActionCommand(ctx, { type: CommandIds.BUY_WITNESS, amount: 1 }, '购买见证');
      return;
    }

    case 'sell_witness': {
      runFactionActionCommand(ctx, { type: CommandIds.SELL_WITNESS, amount: 1 }, '出售见证');
      return;
    }

    case 'defer_sanctum_number': {
      runFactionActionCommand(ctx, { type: CommandIds.DEFER_SANCTUM_NUMBER }, '圣所挪号');
      return;
    }

    case 'tame_dragon': {
      runFactionActionCommand(ctx, { type: CommandIds.TAME_DRAGON }, '驯龙');
      return;
    }

    case 'expose_truth': {
      runFactionActionCommand(ctx, { type: CommandIds.EXPOSE_TRUTH }, '揭穿真相');
      return;
    }

    case 'glance_beyond': {
      const res = submitAndRecord(ctx, { type: CommandIds.GLANCE_BEYOND });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '越界瞥视失败'), 'danger');
        return;
      }
      persistCurrentRun(session);
      const ended = Boolean(session.getRunState()?.isRunEnded());
      ctx.setRouter({ currentPage: ended ? 'MonthReport' : 'FactionDetail' });
      return;
    }

    case 'counter_b_line_takeover': {
      runFactionActionCommand(
        ctx,
        { type: CommandIds.COUNTER_B_LINE_TAKEOVER },
        '反制接管',
      );
      return;
    }

    case 'declare_non_attack': {
      const res = submitAndRecord(ctx, { type: CommandIds.DECLARE_NON_ATTACK });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '发动非攻失败'), 'danger');
        ctx.setRouter({ currentPage: 'FactionDetail' });
        return;
      }
      persistCurrentRun(session);
      ctx.setRouter({ currentPage: 'MonthReport' });
      return;
    }

    case 'end_month': {
      const res = submitAndRecord(ctx, { type: CommandIds.END_MONTH });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '结束本月失败'), 'danger');
        return;
      }
      persistCurrentRun(session);
      const eventPending = Boolean(res.details.event_pending);
      ctx.setRouter({
        currentPage: eventPending ? 'MonthEvent' : 'MonthReport',
      });
      return;
    }

    case 'event_response': {
      const res = submitAndRecord(ctx, {
        type: CommandIds.RESPOND_MONTH_EVENT,
        response_id: intent.responseId,
        ...(intent.cardInstanceId ? { card_instance_id: intent.cardInstanceId } : {}),
      });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '事件响应失败'), 'danger');
        return;
      }
      persistCurrentRun(session);
      const nextPhase = res.snapshot?.phase ?? '';
      if (nextPhase === 'month_event_response') {
        ctx.setRouter({ currentPage: 'MonthEvent' });
        return;
      }
      ctx.setRouter({ currentPage: 'MonthReport' });
      return;
    }

    case 'month_report_continue': {
      const monthDto = session.view(ViewRequest.MONTH);
      if (monthDto instanceof MonthView && monthDto.toViewData().event_pending) {
        ctx.setRouter({ currentPage: 'MonthEvent' });
        return;
      }
      const res = submitAndRecord(ctx, { type: CommandIds.BEGIN_NEXT_MONTH });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '推进下一月失败'), 'danger');
        ctx.setRouter({ currentPage: 'MonthReport' });
        return;
      }
      persistCurrentRun(session);
      const monthNow = session.view(ViewRequest.MONTH);
      const monthNum =
        monthNow instanceof MonthView ? Number(monthNow.toViewData().month ?? 0) : 0;
      const nextMonthTut =
        router.tutorialActive && monthNum > 0
          ? evaluateTutorialStepAdvance(router.tutorialStepIndex, {
              kind: 'month_at_least',
              value: monthNum,
            })
          : null;
      ctx.setRouter({
        currentPage: 'GameMap',
        ...(nextMonthTut !== null ? { tutorialStepIndex: nextMonthTut } : {}),
      });
      return;
    }

    case 'pay_interest': {
      const res = submitAndRecord(ctx, { type: CommandIds.PAY_INTEREST });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '缴纳利息失败'), 'danger');
      } else {
        persistCurrentRun(session);
        ctx.pushToast(t('本月债息已结清'));
      }
      ctx.setRouter({ currentPage: 'MonthReport' });
      return;
    }

    case 'retire': {
      const res = submitAndRecord(ctx, { type: CommandIds.RETIRE });
      if (!res.ok) {
        ctx.pushToast(formatCommandError(res, '申请退休失败'), 'danger');
      } else {
        persistCurrentRun(session);
      }
      ctx.setRouter({ currentPage: 'MonthReport' });
      return;
    }

    case 'locked_faction_hover': {
      // Hover stays silent on toast to avoid spamming while pointer crosses locked corners.
      return;
    }

    case 'open_pause': {
      ctx.setRouter({ pauseOpen: true });
      return;
    }

    case 'resume_requested': {
      ctx.setRouter({ pauseOpen: false });
      return;
    }

    case 'save_export': {
      ctx.onSaveExport?.();
      return;
    }

    case 'save_import': {
      ctx.onSaveImportRequest?.();
      return;
    }

    case 'continue_pressed': {
      const total = gameData.firstRunTutorial.steps.length;
      if (router.tutorialStepIndex + 1 >= total) {
        ctx.setRouter({ tutorialActive: false });
      } else {
        ctx.setRouter({ tutorialStepIndex: router.tutorialStepIndex + 1 });
      }
      return;
    }

    case 'skip_pressed': {
      ctx.setRouter({ tutorialActive: false });
      return;
    }

    case 'tutorial_prompt_accept': {
      ctx.setRouter({ tutorialPromptOpen: false, tutorialActive: true, tutorialStepIndex: 0 });
      return;
    }

    case 'tutorial_prompt_skip': {
      ctx.setRouter({ tutorialPromptOpen: false, tutorialActive: false });
      ctx.pushToast(t('指引已跳过，随时可在暂停菜单重看'));
      return;
    }

    case 'tutorial_dismiss': {
      // 永久跳过：写进本机设置，之后新局/重看都不再自动弹
      saveSettings({
        ...loadSettings(),
        tutorialDismissed: true,
      });
      ctx.setRouter({ tutorialActive: false, tutorialStepIndex: 0 });
      ctx.pushToast(t('已关闭新手指引，之后可在主菜单「初入指引」重看'));
      return;
    }

    case 'retry_pressed': {
      const tut = gameData.firstRunTutorial;
      session.startNewRun(tut.lineage_id, tut.seed, DEFAULT_FACTION_ID);
      submitAndRecord(ctx, { type: CommandIds.BEGIN_FIRST_MONTH });
      ctx.setRouter({
        currentPage: 'GameMap',
        tutorialActive: !loadSettings().tutorialDismissed,
        tutorialStepIndex: 0,
      });
      return;
    }

    case 'return_pressed': {
      ctx.setRouter({
        tutorialActive: false,
        currentPage: 'MainMenu',
      });
      return;
    }
  }
}
