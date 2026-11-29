import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion, readDurationMs, readEasing, safeAnimate } from './tokens';

/**
 * 印章盖下动效：垂直重落 + 极短顿挫回弹 + 朱砂印影扩散
 */
export function animateSealStamp(el: HTMLElement | null | undefined): Animation | null {
  return safeAnimate(
    el,
    [
      {
        opacity: 0,
        transform: 'scale(1.65) translateY(-10px) rotate(-6deg)',
        boxShadow: '0 0 0 0 rgba(166, 59, 42, 0)',
      },
      {
        opacity: 1,
        transform: 'scale(0.94) translateY(1px) rotate(-1deg)',
        boxShadow: '0 0 18px 2px rgba(166, 59, 42, 0.55)',
        offset: 0.62,
      },
      {
        opacity: 1,
        transform: 'scale(1) translateY(0) rotate(-1.5deg)',
        boxShadow: '0 0 0 0 rgba(166, 59, 42, 0)',
      },
    ],
    {
      duration: readDurationMs('normal') + 80,
      easing: readEasing('stamp'),
      fill: 'forwards',
    },
  );
}

/**
 * 暴露上升动效：短促水平震颤 + 朱红脉冲警示
 */
export function animateExposureSpike(el: HTMLElement | null | undefined): Animation | null {
  return safeAnimate(
    el,
    [
      { transform: 'translate3d(0, 0, 0)', boxShadow: 'inset 0 0 0 1px rgba(166, 59, 42, 0)' },
      {
        transform: 'translate3d(-5px, 0, 0)',
        boxShadow: 'inset 0 0 24px rgba(166, 59, 42, 0.45), 0 0 12px rgba(166, 59, 42, 0.4)',
        offset: 0.18,
      },
      {
        transform: 'translate3d(5px, 0, 0)',
        boxShadow: 'inset 0 0 18px rgba(166, 59, 42, 0.35)',
        offset: 0.38,
      },
      { transform: 'translate3d(-3px, 0, 0)', offset: 0.58 },
      { transform: 'translate3d(2px, 0, 0)', offset: 0.78 },
      { transform: 'translate3d(0, 0, 0)', boxShadow: 'inset 0 0 0 1px rgba(166, 59, 42, 0)' },
    ],
    {
      duration: readDurationMs('slow'),
      easing: readEasing('standard'),
    },
  );
}

/**
 * 数值滚动 Hook（用于 HUD 属性、银钱、暴露、理智平滑跳变）
 */
export function useRollingNumber(target: number, durationMs?: number): number {
  const [display, setDisplay] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target || prefersReducedMotion()) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const dur = durationMs ?? readDurationMs('slow');
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(dur, 1));
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}
