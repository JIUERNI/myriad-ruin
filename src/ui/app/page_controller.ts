import { gameData } from '../../data';

export type PageId =
  | 'MainMenu'
  | 'Opening'
  | 'Settings'
  | 'Items'
  | 'SaveLoad'
  | 'LineageSelect'
  | 'GameMap'
  | 'LocationDetail'
  | 'FactionDetail'
  | 'Person'
  | 'DarkInsert'
  | 'ConfirmPanel'
  | 'MonthEvent'
  | 'MonthReport';

export type ConfirmKind = 'faction_intervention' | 'dark_insert';

export interface ConfirmPendingState {
  kind: ConfirmKind;
  returnPage: PageId;
  title: string;
  kicker: string;
  bodyLines: string[];
  warningNote?: string;
  tone: 'default' | 'danger';
  sealText: string;
  payload: {
    factionId: string;
    cardInstanceId: string;
    interventionId?: string;
    position?: 'top' | 'middle' | 'bottom';
  };
}

export interface PageRouterState {
  currentPage: PageId;
  confirmReturnPage: PageId;
  confirmPending: ConfirmPendingState | null;
  selectedLineageId: string;
  /** 序章翻到第几屏（0 起） */
  openingPage: number;
  /** 序章当前相位：黑屏 / 家世 VN / 收束 */
  openingPhase: 'prelude' | 'lineage' | 'closing';
  pendingLineageId: string;
  pendingFactionId: string;
  /** 浮层返回页（设置/道具/存读档） */
  overlayReturnPage: PageId;
  selectedFactionId: string;
  selectedLocationId: string;
  selectedPersonId: string;
  selectedCardInstanceId: string | null;
  selectedDarkBand: 'top' | 'middle' | 'bottom';
  pauseOpen: boolean;
  tutorialActive: boolean;
  tutorialStepIndex: number;
  /** 开局是否弹出「要不要新手指引」 */
  tutorialPromptOpen: boolean;
  lastNotice: string;
}

export const DEFAULT_PAGE: PageId = 'MainMenu';
export const DEFAULT_LOCATION_ID = 'tavern';
export const DEFAULT_FACTION_ID = 'yiti';
export const DEFAULT_INSERT_BAND: 'top' | 'middle' | 'bottom' = 'middle';

export function createInitialRouterState(): PageRouterState {
  return {
    currentPage: DEFAULT_PAGE,
    confirmReturnPage: 'GameMap',
    confirmPending: null,
    selectedLineageId: gameData.lineages[0]?.id ?? '',
    openingPage: 0,
    openingPhase: 'prelude',
    pendingLineageId: '',
    pendingFactionId: '',
    overlayReturnPage: 'GameMap',
    selectedFactionId: DEFAULT_FACTION_ID,
    selectedLocationId: DEFAULT_LOCATION_ID,
    selectedPersonId: '',
    selectedCardInstanceId: null,
    selectedDarkBand: DEFAULT_INSERT_BAND,
    pauseOpen: false,
    tutorialActive: false,
    tutorialStepIndex: 0,
    tutorialPromptOpen: false,
    lastNotice: '',
  };
}

/**
 * Matches PageController._can_pause_game():
 * ConfirmPanel uses ESC to cancel; MainMenu & LineageSelect have no in-run state to pause.
 */
export function canPauseOnPage(page: PageId): boolean {
  return page !== 'MainMenu' && page !== 'LineageSelect' && page !== 'ConfirmPanel';
}

/**
 * Matches PageController._unhandled_input() ESC back-navigation stack.
 */
export function resolveEscapeTransition(state: PageRouterState): Partial<PageRouterState> | null {
  if (state.pauseOpen) {
    return { pauseOpen: false };
  }
  switch (state.currentPage) {
    case 'ConfirmPanel':
      return {
        currentPage: state.confirmReturnPage,
        confirmPending: null,
      };
    case 'DarkInsert':
      return { currentPage: 'FactionDetail' };
    case 'Person':
      return { currentPage: 'FactionDetail' };
    case 'Opening':
      return { currentPage: 'MainMenu' };
    case 'Settings':
    case 'Items':
    case 'SaveLoad':
      return { currentPage: state.overlayReturnPage };
    case 'LocationDetail':
    case 'FactionDetail':
      return { currentPage: 'GameMap' };
    default:
      if (canPauseOnPage(state.currentPage)) {
        return { pauseOpen: true };
      }
      return null;
  }
}

export function normalizePageId(raw: string): PageId {
  switch (raw) {
    case 'MainMenu':
    case 'LineageSelect':
    case 'GameMap':
    case 'LocationDetail':
    case 'FactionDetail':
    case 'Person':
    case 'Opening':
    case 'Settings':
    case 'Items':
    case 'SaveLoad':
    case 'DarkInsert':
    case 'ConfirmPanel':
    case 'MonthEvent':
    case 'MonthReport':
      return raw;
    default:
      return DEFAULT_PAGE;
  }
}

export function resolvePageForRestoredPhase(
  phase: string,
  runEnded: boolean,
): PageId {
  if (runEnded || phase === 'month_report') {
    return 'MonthReport';
  }
  if (phase === 'month_event_response') {
    return 'MonthEvent';
  }
  return 'GameMap';
}

/**
 * Checks whether an intent or post-action state satisfies the current tutorial step's advance rule.
 */
export function evaluateTutorialStepAdvance(
  stepIndex: number,
  trigger:
    | { kind: 'manual' }
    | { kind: 'page'; page: PageId }
    | { kind: 'location_open'; locationId: string }
    | { kind: 'location_slot_occupied'; locationId: string; slotIndex: number }
    | { kind: 'faction_open' }
    | { kind: 'dark_inserted' }
    | { kind: 'month_at_least'; value: number },
): number | null {
  const steps = gameData.firstRunTutorial.steps;
  const step = steps[stepIndex];
  if (!step) return null;
  const adv = step.advance;
  if (adv.type !== trigger.kind) return null;

  if (adv.type === 'manual' && trigger.kind === 'manual') {
    return stepIndex + 1;
  }
  if (adv.type === 'page' && trigger.kind === 'page' && adv.page === trigger.page) {
    return stepIndex + 1;
  }
  if (
    adv.type === 'location_open' &&
    trigger.kind === 'location_open' &&
    adv.location_id === trigger.locationId
  ) {
    return stepIndex + 1;
  }
  if (
    adv.type === 'location_slot_occupied' &&
    trigger.kind === 'location_slot_occupied' &&
    adv.location_id === trigger.locationId &&
    adv.slot_index === trigger.slotIndex
  ) {
    return stepIndex + 1;
  }
  if (adv.type === 'faction_open' && trigger.kind === 'faction_open') {
    return stepIndex + 1;
  }
  if (adv.type === 'dark_inserted' && trigger.kind === 'dark_inserted') {
    return stepIndex + 1;
  }
  if (adv.type === 'month_at_least' && trigger.kind === 'month_at_least') {
    return (adv.value ?? 0) <= trigger.value ? stepIndex + 1 : null;
  }
  return null;
}
