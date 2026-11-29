import { getLocale, t } from '../../i18n';
import { loadRun } from '../../platform/save';
import type { MainMenuViewDTO } from '../screens/types';
import { translateFactionName } from './shared';

export interface AdaptMainMenuInput {
  versionLabel?: string;
}

export function adaptMainMenu(input: AdaptMainMenuInput = {}): MainMenuViewDTO {
  const locale = getLocale() === 'en' ? 'en' : 'zh';
  const saved = loadRun();
  let saveSummary: string | undefined;

  if (saved !== null) {
    const factionText = saved.faction_id ? translateFactionName(saved.faction_id) : '';
    const monthText = t('第 %d 月', saved.month);
    saveSummary = factionText.length > 0 ? `${monthText} · ${factionText}` : monthText;
  }

  return {
    locale,
    hasSave: saved !== null,
    saveSummary,
    versionLabel: input.versionLabel ?? 'MYRIAD RUIN // WEB EDITION v1.0',
  };
}
