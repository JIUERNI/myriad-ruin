/**
 * Motion token readers: reads durations and easings from CSS tokens (--fs-dur-*, --fs-ease-*)
 * and honors `prefers-reduced-motion: reduce`.
 */

export type DurationToken = 'instant' | 'fast' | 'normal' | 'slow' | 'ritual';
export type EasingToken = 'standard' | 'ink' | 'stamp' | 'linear';

const DEFAULT_DURATIONS: Record<DurationToken, number> = {
  instant: 90,
  fast: 160,
  normal: 240,
  slow: 420,
  ritual: 680,
};

const DEFAULT_EASINGS: Record<EasingToken, string> = {
  standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
  ink: 'cubic-bezier(0.16, 0.84, 0.44, 1)',
  stamp: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
  linear: 'linear',
};

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function parseMs(raw: string, fallback: number): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.endsWith('ms')) {
    const n = Number.parseFloat(trimmed.slice(0, -2));
    return Number.isFinite(n) ? n : fallback;
  }
  if (trimmed.endsWith('s')) {
    const n = Number.parseFloat(trimmed.slice(0, -1));
    return Number.isFinite(n) ? n * 1000 : fallback;
  }
  const n = Number.parseFloat(trimmed);
  return Number.isFinite(n) ? n : fallback;
}

export function readDurationMs(token: DurationToken): number {
  if (prefersReducedMotion()) return 1;
  const fallback = DEFAULT_DURATIONS[token];
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--fs-dur-${token}`);
  return parseMs(value, fallback);
}

export function readEasing(token: EasingToken): string {
  const fallback = DEFAULT_EASINGS[token];
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--fs-ease-${token}`).trim();
  return value || fallback;
}

export function safeAnimate(
  el: HTMLElement | null | undefined,
  keyframes: Keyframe[] | PropertyIndexedKeyframes,
  options: KeyframeAnimationOptions,
): Animation | null {
  if (!el || typeof el.animate !== 'function') return null;
  if (prefersReducedMotion()) {
    return el.animate(keyframes, { ...options, duration: 1, delay: 0 });
  }
  return el.animate(keyframes, options);
}
