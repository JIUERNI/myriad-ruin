import { getLocale, t } from '../../i18n';
import { loadRun } from '../../platform/save';
import type { PauseMenuViewDTO } from '../screens/types';

export interface AdaptPauseMenuInput {
  month: number;
  musicOn?: boolean;
  sfxOn?: boolean;
  lastSavedText?: string;
}

export function adaptPauseMenu(input: AdaptPauseMenuInput): PauseMenuViewDTO {
  const locale = getLocale() === 'en' ? 'en' : 'zh';
  let lastSavedText = input.lastSavedText;

  if (!lastSavedText) {
    const saved = loadRun();
    if (saved !== null) {
      lastSavedText = `${t('第 %d 月', saved.month)} · ${saved.saved_at.slice(0, 19).replace('T', ' ')}`;
    } else {
      lastSavedText = '尚无本地自动存档';
    }
  }

  return {
    month: input.month,
    locale,
    musicOn: input.musicOn ?? true,
    sfxOn: input.sfxOn ?? true,
    lastSavedText,
  };
}
