import { gameData } from '../../data';
import { td } from '../../i18n';
import type { TutorialOverlayViewDTO } from '../screens/types';

export interface AdaptTutorialOverlayInput {
  stepIndex: number;
  canContinue?: boolean;
}

const SPOTLIGHT_PRESETS: Record<
  string,
  {
    spotlight: TutorialOverlayViewDTO['spotlight'];
    bubblePlacement: TutorialOverlayViewDTO['bubblePlacement'];
  }
> = {
  StatusBar: {
    spotlight: { leftPct: 3, topPct: 7, widthPct: 94, heightPct: 12 },
    bubblePlacement: 'bottom',
  },
  Hand: {
    spotlight: { leftPct: 24, topPct: 73, widthPct: 52, heightPct: 24 },
    bubblePlacement: 'top',
  },
  EndMonth: {
    spotlight: { leftPct: 81, topPct: 78, widthPct: 15, heightPct: 14 },
    bubblePlacement: 'top',
  },
  Faction: {
    spotlight: { leftPct: 4, topPct: 22, widthPct: 24, heightPct: 20 },
    bubblePlacement: 'bottom',
  },
  Location: {
    spotlight: { leftPct: 33, topPct: 28, widthPct: 34, heightPct: 40 },
    bubblePlacement: 'bottom',
  },
};

function resolveSpotlight(targets: readonly string[]): {
  spotlight: TutorialOverlayViewDTO['spotlight'];
  bubblePlacement: TutorialOverlayViewDTO['bubblePlacement'];
} {
  const first = targets[0] ?? '';
  if (first.includes('StatusBar')) return SPOTLIGHT_PRESETS.StatusBar!;
  if (first.startsWith('Hand')) return SPOTLIGHT_PRESETS.Hand!;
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
    };
  }

  const preset = resolveSpotlight(step.targets);
  const detailText = step.why
    ? `${td(step.body)}\n\n${td(step.why)}`
    : td(step.body);

  return {
    stepIndex: clampedIdx + 1,
    totalSteps,
    title: td(step.title),
    coachLine: `${td(step.chapter)} (${clampedIdx + 1}/${totalSteps})`,
    detailText,
    spotlight: preset.spotlight,
    bubblePlacement: preset.bubblePlacement,
    canContinue: input.canContinue ?? true,
  };
}
