import type { CardArtFaction, CardArtType } from '../art';

/**
 * 37+ UI Intent types aligned with research/05_port_spec.md §4.3(C)
 * Every Screen receives `{ view, onIntent }` and emits strongly-typed intents.
 */
export type UiIntent =
  | { type: 'new_run' }
  | { type: 'continue_run' }
  | { type: 'tutorial_start' }
  | { type: 'opening_next' }
  | { type: 'open_settings' }
  | { type: 'open_items' }
  | { type: 'open_saveload' }
  | { type: 'close_overlay' }
  | { type: 'set_music_volume'; value: number }
  | { type: 'set_sfx_volume'; value: number }
  | { type: 'save_to_slot'; slot: 1 | 2 | 3 }
  | { type: 'load_from_slot'; slot: 1 | 2 | 3 }
  | { type: 'toggle_locale' }
  | { type: 'quit' }
  | { type: 'lineage_select'; lineageId: string; factionId: string }
  | { type: 'navigate'; page: string }
  | { type: 'return_to_main_menu' }
  | { type: 'open_location'; locationId: string }
  | { type: 'open_faction'; factionId: string }
  | { type: 'open_person'; factionId: string; personId: string }
  | { type: 'close_person' }
  | { type: 'open_dark_insert'; factionId: string }
  | { type: 'dark_slot_select'; position: 'top' | 'middle' | 'bottom' }
  | { type: 'request_location_confirm'; locationId: string; slotIndex: number; cardInstanceId: string }
  | { type: 'request_faction_confirm'; factionId: string; cardInstanceId: string }
  | { type: 'request_insert_confirm'; factionId: string; position: 'top' | 'middle' | 'bottom'; cardInstanceId: string }
  | { type: 'confirm_submit' }
  | { type: 'cancel_confirm' }
  | { type: 'commit_meditation' }
  | { type: 'whitewash_exposure' }
  | { type: 'maintain_faction_vision'; factionId: string }
  | { type: 'suppress_pollution'; factionId: string }
  | { type: 'promote_rank'; factionId: string }
  | { type: 'complete_rank_branch'; factionId: string; branchId: string }
  | { type: 'commit_faction_intel'; factionId: string }
  | { type: 'assign_person_to_faction'; factionId: string; personId: string }
  | { type: 'advance_person_quest'; factionId: string; personId: string; pathIndex?: number }
  | { type: 'use_item'; itemId: string }
  | { type: 'discard_hand_card'; cardInstanceId: string }
  | { type: 'buy_pill'; pillId?: string }
  | { type: 'spend_clue'; mode?: string; nodeId?: string }
  | { type: 'cast_spell'; cardInstanceId: string; spellId: string }
  | { type: 'train_person'; personInstanceId: string; trainingId: string }
  | { type: 'substitute_person'; personInstanceId: string; targetId: string }
  | { type: 'commit_home_training'; attr: string }
  | { type: 'manage_industry'; factionId: string }
  | { type: 'commit_faction_contest'; factionId: string; targetId: string }
  | { type: 'commit_faction_operation'; factionId: string; opId: string }
  | { type: 'activate_sanctum'; factionId: string }
  | { type: 'buy_witness'; urgent?: boolean }
  | { type: 'sell_witness' }
  | {
      type: 'sect_tournament';
      action: 'start' | 'stage' | 'bribe' | 'report' | 'postpone' | 'dark_override';
      tiers?: number;
    }
  | { type: 'defer_sanctum_number' }
  | { type: 'tame_dragon'; factionId: string }
  | { type: 'expose_truth'; factionId: string }
  | { type: 'glance_beyond'; factionId: string }
  | { type: 'counter_b_line_takeover'; factionId: string }
  | { type: 'declare_non_attack'; factionId: string }
  | { type: 'end_month' }
  | { type: 'month_report_continue' }
  | { type: 'event_response'; eventId: string; responseId: string; cardInstanceId?: string }
  | { type: 'pay_interest' }
  | { type: 'retire' }
  | { type: 'locked_faction_hover'; factionId: string }
  | { type: 'open_pause' }
  | { type: 'resume_requested' }
  | { type: 'save_export' }
  | { type: 'save_import' }
  | { type: 'continue_pressed' }
  | { type: 'skip_pressed' }
  | { type: 'tutorial_dismiss' }
  | { type: 'tutorial_prompt_accept' }
  | { type: 'tutorial_prompt_skip' }
  | { type: 'retry_pressed' }
  | { type: 'return_pressed' };

export interface ScreenProps<TView> {
  view: TView;
  onIntent: (intent: UiIntent) => void;
}

/* ==================== Shared Card & Slot DTOs ==================== */
export interface CardDTO {
  instanceId: string;
  definitionId: string;
  title: string;
  description: string;
  effectText?: string;
  badge: string;
  cardType: CardArtType;
  subtype?: string;
  faction?: CardArtFaction;
  surface?: 'silk' | 'burned';
  /** 人物卡：取立绘用的卡定义 ID（缺图回落「未画完的剪影」） */
  portraitCardId?: string;
  /** 卡面角标：费用 / 时机等，最多两枚 */
  marks?: Array<{ text: string; tone?: 'ink' | 'accent' | 'muted' }>;
}

export interface LocationSlotDTO {
  targetId: string;
  slotIndex: number;
  label: string;
  available: boolean;
  lockReason?: string;
  occupiedBy?: string | null;
  resolutionTiming: string;
  checkText?: string;
  rewardText?: string;
}

/* ==================== 1. MainMenu ==================== */
export interface MainMenuViewDTO {
  locale: 'zh' | 'en';
  hasSave: boolean;
  saveSummary?: string;
  versionLabel: string;
}

/* ==================== 2. LineageSelect ==================== */
export interface LineageEntryDTO {
  lineageId: string;
  displayName: string;
  attributes: { physique: number; intellect: number; sorcery: number; prestige: number };
  openingText: string;
  traitText: string;
  drawbackText: string;
}

export interface LineageSelectViewDTO {
  originFactions: Array<{ id: string; name: string; subtitle: string }>;
  lineages: LineageEntryDTO[];
  openingVnPages: Array<{ speaker: string; seal: string; meta: string; lines: string[] }>;
}

/* ==================== 3 & 4. GameMap + MapWorld ==================== */
export interface MapLocationSummaryDTO {
  locationId: string;
  label: string;
  /** 地点用途说明（一行，给不熟设定的玩家） */
  subtitle?: string;
  unlocked: boolean;
  occupiedCount: number;
  totalSlots: number;
  tag?: string;
  /** '!' 有人在等你 / '?' 还有没揭开的槽 */
  questMark?: string;
  /** Normalized map position [0..1] */
  x: number;
  y: number;
}

export interface MapFactionSummaryDTO {
  factionId: CardArtFaction;
  name: string;
  anonymousLabel: string;
  unlocked: boolean;
  collapsed: boolean;
  power: number;
  pollution: number;
  alert: number;
  stance: string;
  rankName: string;
  faceUpTitle?: string;
  corner: 'tl' | 'tr' | 'bl' | 'br';
}

export interface MapViewDTO {
  month: number;
  phase: string;
  worldStage: string;
  realmName: string;
  actionBudget: number;
  actionBudgetMax: number;
  money: number;
  clues: number;
  darkCount: number;
  darkLimit: number;
  attributes: { physique: number; intellect: number; sorcery: number; prestige: number };
  sanity: number;
  sanityMax: number;
  erosion: number;
  erosionMax: number;
  exposure: number;
  exposureMax: number;
  momentum: number;
  interestDue: number;
  monthlyObjective: string;
  canEndMonth: boolean;
  locations: MapLocationSummaryDTO[];
  factions: MapFactionSummaryDTO[];
  hand: CardDTO[];
}

/* ==================== 5. LocationDetail ==================== */
export interface LocationDetailViewDTO {
  locationId: string;
  label: string;
  subtitle: string;
  unlocked: boolean;
  slots: LocationSlotDTO[];
  exposure: number;
  exposureMax: number;
  sanity: number;
  sanityMax: number;
  money: number;
  actionBudget: number;
  canMeditate: boolean;
  meditationHint: string;
  canWhitewash: boolean;
  whitewashHint: string;
  hand: CardDTO[];
}

/* ==================== 6. FactionDetail ==================== */
export interface FactionSubActionDTO {
  id: string;
  label: string;
  costText?: string;
  desc: string;
  enabled: boolean;
  disabledReason?: string;
  danger?: boolean;
  intent: UiIntent;
}

export interface FactionActionSectionDTO {
  id: 'rank' | 'operations' | 'sanctum' | 'training' | 'endgame';
  title: string;
  kicker: string;
  actions: FactionSubActionDTO[];
}

/* ==================== 6b. Person（人物录） ==================== */
export interface PersonnelEntryDTO {
  id: string;
  name: string;
  role: string;
  status: 'available' | 'used' | 'selected';
  portraitCardId: string;
  factionId: CardArtFaction;
  paths: string[];
  pathIndex: number;
  demand: string;
}

export interface PersonPathStepDTO {
  stage: number;
  text: string;
}

export interface PersonPathDTO {
  index: number;
  name: string;
  subtitle: string;
  deathTrigger: string;
  steps: PersonPathStepDTO[];
  done: number;
  state: 'ready' | 'locked' | 'done';
  /** 这条路现在能不能推（已派驻且未结） */
  ready: boolean;
}

export interface PersonDetailViewDTO {
  factionId: CardArtFaction;
  factionName: string;
  personId: string;
  name: string;
  identity: string;
  demand: string;
  alive: boolean;
  assigned: boolean;
  /** 手牌里这个人对应的人物卡实例；有值才能派驻 */
  assignableCardInstanceId?: string;
  stage: number;
  maxStage: number;
  pathIndex: number;
  paths: PersonPathDTO[];
  roster: PersonnelEntryDTO[];
  portraitCardId: string;
  sealChar: string;
  canAdvance: boolean;
  advanceCost: string;
}

export interface FactionDetailViewDTO {
  factionId: CardArtFaction;
  name: string;
  /** 这一家是什么、能做什么 */
  blurb?: string;
  unlocked: boolean;
  collapsed: boolean;
  power: number;
  pollution: number;
  alert: number;
  stance: string;
  rankName: string;
  rankTierId: string;
  visionText: string;
  canMaintainVision: boolean;
  canSuppressPollution: boolean;
  darkInsertUnlocked: boolean;
  canInsertDark?: boolean;
  darkInsertReason?: string;
  darkInsertsThisMonth: number;
  darkInsertLimit: number;
  pendingDarkCount: number;
  flaws: Array<{ label: string; found: boolean }>;
  flawConclusion: string;
  faceUpCard: CardDTO;
  forecastText: string;
  forecastMasked: boolean;
  personnel: PersonnelEntryDTO[];
  canDeclareNonAttack: boolean;
  nonAttackScore: number;
  /** 非攻明细一行：分数 + 各类投入 */
  nonAttackLine?: string;
  nonAttackThreshold: number;
  subMenuSections: FactionActionSectionDTO[];
  hand: CardDTO[];
}

/* ==================== 7. DarkInsert ==================== */
export interface DarkInsertViewDTO {
  factionId: CardArtFaction;
  factionName: string;
  month: number;
  minMonth: number;
  insertsUsed: number;
  insertLimit: number;
  exposureCost: number;
  bands: Array<{
    position: 'top' | 'middle' | 'bottom';
    label: string;
    multiplier: string;
    riskNote: string;
    available: boolean;
    lockReason?: string;
  }>;
  darkCards: CardDTO[];
}

/* ==================== 8. ConfirmPanel ==================== */
export interface ConfirmPanelViewDTO {
  title: string;
  kicker: string;
  bodyLines: string[];
  warningNote?: string;
  tone: 'default' | 'danger';
  confirmLabel: string;
  cancelLabel: string;
  sealText: string;
}

/* ==================== 9. MonthEvent ==================== */
export interface MonthEventOptionDTO {
  id: string;
  label: string;
  desc: string;
  kind: 'accept' | 'reject' | 'check' | 'dark';
  attrName?: string;
  attrValue?: number;
  difficulty?: number;
  enabled: boolean;
  disabledReason?: string;
}

export interface MonthEventViewDTO {
  month: number;
  eventIndex: number;
  eventTotal: number;
  eventId: string;
  title: string;
  kicker: string;
  seed: string;
  lines: string[];
  options: MonthEventOptionDTO[];
}

/* ==================== 10. MonthReport & Ending ==================== */
export interface MonthReportViewDTO {
  month: number;
  isEnding: boolean;
  ending?: {
    id: string;
    category: 'victory' | 'pseudo' | 'defeat';
    outcomeName: string;
    title: string;
    body: string[];
  epilogue?: string;
  };
  decisions: string[];
  resourceDeltas?: Array<{
    label: string;
    before: number;
    after: number;
    deltaText: string;
    danger?: boolean;
  }>;
  factionMoves: Array<{ factionName: string; summary: string; alertDelta?: string }>;
  ledger: {
    moneyStart: number;
    moneyEnd: number;
    interestDue: number;
    interestPaid: boolean;
    exposureEnd: number;
    canPayInterest: boolean;
    canRetire: boolean;
  };
  evidenceCount: number;
  eventLog: Array<{ tag: string; text: string; danger?: boolean }>;
}

/* ==================== 11. PauseMenu ==================== */
export interface PauseMenuViewDTO {
  month: number;
  locale: 'zh' | 'en';
  musicOn: boolean;
  sfxOn: boolean;
  lastSavedText: string;
}

/* ==================== 12. TutorialOverlay ==================== */
export interface TutorialOverlayViewDTO {
  stepIndex: number;
  totalSteps: number;
  title: string;
  coachLine: string;
  detailText: string;
  /** 折叠的「为什么」 */
  whyText?: string;
  /** 每步一句「本能」旁白 */
  voiceText?: string;
  /** 当前页面是否该显示教程气泡 */
  visible?: boolean;
  /** Spotlight box in % of 1600x900 viewport */
  spotlight: { leftPct: number; topPct: number; widthPct: number; heightPct: number };
  bubblePlacement: 'bottom' | 'top' | 'left' | 'right';
  canContinue: boolean;
}
