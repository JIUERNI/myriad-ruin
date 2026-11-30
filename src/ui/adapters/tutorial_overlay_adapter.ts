import { gameData } from '../../data';
import { td } from '../../i18n';
import type { TutorialOverlayViewDTO } from '../screens/types';

export interface AdaptTutorialOverlayInput {
  stepIndex: number;
  canContinue?: boolean;
  /** 当前页面 id，用于同一步在不同页面上框不同东西 */
  page?: string;
}

const SPOTLIGHT_PRESETS: Record<
  string,
  {
    spotlight: TutorialOverlayViewDTO['spotlight'];
    bubblePlacement: TutorialOverlayViewDTO['bubblePlacement'];
  }
> = {
  StatusBar: {
    spotlight: { leftPct: 3, topPct: 2, widthPct: 94, heightPct: 9 },
    bubblePlacement: 'bottom',
  },
  Hand: {
    spotlight: { leftPct: 24, topPct: 73, widthPct: 52, heightPct: 24 },
    bubblePlacement: 'top',
  },
  EndMonth: {
    spotlight: { leftPct: 36, topPct: 56, widthPct: 27, heightPct: 12 },
    bubblePlacement: 'top',
  },
  Faction: {
    spotlight: { leftPct: 2, topPct: 62, widthPct: 14, heightPct: 32 },
    bubblePlacement: 'top',
  },
  DarkPanel: {
    spotlight: { leftPct: 47, topPct: 10, widthPct: 25, heightPct: 35 },
    bubblePlacement: 'bottom',
  },
  BackButton: {
    spotlight: { leftPct: 89, topPct: 2, widthPct: 9, heightPct: 6 },
    bubblePlacement: 'bottom',
  },
  LocationDetail: {
    spotlight: { leftPct: 30, topPct: 16, widthPct: 27, heightPct: 32 },
    bubblePlacement: 'bottom',
  },
  Locations: {
    spotlight: { leftPct: 25, topPct: 13, widthPct: 54, heightPct: 41 },
    bubblePlacement: 'bottom',
  },
  Location: {
    spotlight: { leftPct: 33, topPct: 26, widthPct: 34, heightPct: 34 },
    bubblePlacement: 'bottom',
  },
  Location1: { spotlight: { leftPct: 26, topPct: 14, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location2: { spotlight: { leftPct: 38, topPct: 14, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location3: { spotlight: { leftPct: 51, topPct: 14, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location4: { spotlight: { leftPct: 63, topPct: 14, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location5: { spotlight: { leftPct: 32, topPct: 35, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location6: { spotlight: { leftPct: 45, topPct: 35, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
  Location7: { spotlight: { leftPct: 57, topPct: 35, widthPct: 11, heightPct: 18 }, bubblePlacement: 'bottom' },
};

const STEP_PAGES: string[][] = [
  ['GameMap'], // 1 顶栏
  ['GameMap'], // 2 地点
  ['GameMap'], // 3 手牌
  ['GameMap'], // 4 结束本月
  ['GameMap', 'LocationDetail'], // 5 去酒馆放牌
  ['LocationDetail'], // 6 结算
  ['LocationDetail', 'GameMap'], // 7 返回舆图并结束
  ['GameMap', 'FactionDetail'], // 8 势力
  ['Hand', 'GameMap', 'FactionDetail', 'DarkInsert', 'ConfirmPanel'], // 9 暗牌
  ['GameMap'], // 10 自由
];

function stepVisible(index: number, page: string): boolean {
  const allowed = STEP_PAGES[index];
  if (!allowed) return true;
  return allowed.includes(page);
}

function resolveSpotlight(targets: readonly string[]): {
  spotlight: TutorialOverlayViewDTO['spotlight'];
  bubblePlacement: TutorialOverlayViewDTO['bubblePlacement'];
} {
  const first = targets[0] ?? '';
  if (first.length === 0) {
    return {
      spotlight: { leftPct: 0, topPct: 0, widthPct: 0, heightPct: 0 },
      bubblePlacement: 'bottom',
    };
  }
  if (first.includes('StatusBar')) return SPOTLIGHT_PRESETS.StatusBar!;
  if (first.startsWith('Hand')) return SPOTLIGHT_PRESETS.Hand!;
  if (first.startsWith('LocationDetail')) return SPOTLIGHT_PRESETS.LocationDetail!;
  if (first.endsWith('/Locations') || first.endsWith('Locations')) return SPOTLIGHT_PRESETS.Locations!;
  if (first.includes('/Location')) {
    const m = first.match(/Location(\d+)/);
    const key = m ? `Location${m[1]}` : '';
    if (key && SPOTLIGHT_PRESETS[key]) return SPOTLIGHT_PRESETS[key]!;
  }
  if (first.includes('EndMonth')) return SPOTLIGHT_PRESETS.EndMonth!;
  if (first.includes('Faction') || first.includes('yiti')) return SPOTLIGHT_PRESETS.Faction!;
  return SPOTLIGHT_PRESETS.Location!;
}

export function adaptTutorialOverlay(input: AdaptTutorialOverlayInput): TutorialOverlayViewDTO {
  const steps = gameData.firstRunTutorial.steps;
  const totalSteps = Math.max(1, steps.length);
  const clampedIdx = Math.max(0, Math.min(input.stepIndex, totalSteps - 1));
  const step = steps[clampedIdx];

  if (!step) {
    return {
      stepIndex: 1,
      totalSteps: 1,
      title: td('初入指引'),
      coachLine: 'TUTORIAL',
      detailText: td('按提示推进本月行动并关注暴露与理智上限。'),
      spotlight: SPOTLIGHT_PRESETS.StatusBar!.spotlight,
      bubblePlacement: 'bottom',
      canContinue: input.canContinue ?? true,
      visible: stepVisible(clampedIdx, input.page ?? 'GameMap'),
    };
  }

  const detailTarget = step.targets.find((t) => t.startsWith('LocationDetail'));
  const factionTarget = step.targets.find((t) => t.startsWith('FactionDetail'));
  const wantsBack =
    input.page === 'LocationDetail' &&
    step.targets.some((t) => t.includes('EndMonth') || t.includes('MonthReport'));
  const preset =
    input.page === 'FactionDetail' && factionTarget
      ? SPOTLIGHT_PRESETS.DarkPanel!
      : input.page === 'LocationDetail' && (detailTarget || wantsBack)
      ? wantsBack
        ? SPOTLIGHT_PRESETS.BackButton!
        : SPOTLIGHT_PRESETS.LocationDetail!
      : resolveSpotlight(step.targets);
  const bodyText = td(step.body);
  const whyText = step.why ? td(step.why) : '';
  const voiceText = (step as { voice?: string }).voice ? td((step as { voice?: string }).voice!) : '';

  return {
    stepIndex: clampedIdx + 1,
    totalSteps,
    title: td(step.title),
    coachLine: `${td(step.chapter)} (${clampedIdx + 1}/${totalSteps})`,
    detailText: bodyText,
    whyText: whyText.length > 0 ? whyText : undefined,
    voiceText: voiceText.length > 0 ? voiceText : undefined,
    spotlight: preset.spotlight,
    bubblePlacement: preset.bubblePlacement,
    canContinue: input.canContinue ?? true,
    visible: stepVisible(clampedIdx, input.page ?? 'GameMap'),
  };
}
