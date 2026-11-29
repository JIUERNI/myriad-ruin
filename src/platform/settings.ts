import { getLocale, normalizeLocale, setLocale, type Locale } from '../i18n';

const SETTINGS_STORAGE_KEY = 'myriad_ruin.settings.v1';

export interface AppSettings {
  locale: Locale;
  /** 0..1，默认 0.7 */
  musicVolume?: number;
  sfxVolume?: number;
  /** 新手指引已永久关闭 */
  tutorialDismissed?: boolean;
}

export function loadSettings(): AppSettings {
  try {
    if (typeof window === 'undefined') {
      return { locale: getLocale() };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { locale: getLocale() };
    }
    const parsed = JSON.parse(raw) as {
      locale?: unknown;
      musicVolume?: unknown;
      sfxVolume?: unknown;
      tutorialDismissed?: unknown;
    };
    const locale = normalizeLocale(typeof parsed.locale === 'string' ? parsed.locale : undefined);
    setLocale(locale);
    return {
      locale,
      musicVolume: typeof parsed.musicVolume === 'number' ? parsed.musicVolume : undefined,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : undefined,
      tutorialDismissed: parsed.tutorialDismissed === true,
    };
  } catch {
    return { locale: getLocale() };
  }
}

export function saveSettings(settings: AppSettings): void {
  const locale = setLocale(settings.locale);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({
          locale,
          ...(settings.musicVolume !== undefined ? { musicVolume: settings.musicVolume } : {}),
          ...(settings.sfxVolume !== undefined ? { sfxVolume: settings.sfxVolume } : {}),
          ...(settings.tutorialDismissed !== undefined
            ? { tutorialDismissed: settings.tutorialDismissed }
            : {}),
        }),
      );
    }
  } catch {
    // Ignore storage quota/security errors in restricted file:// contexts.
  }
}

export function toggleLocaleSetting(): Locale {
  const next: Locale = getLocale() === 'zh_CN' ? 'en' : 'zh_CN';
  saveSettings({ locale: next });
  return next;
}
