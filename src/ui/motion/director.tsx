import { getLocale, t } from '../../i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ProceduralCanvas, renderInkWash } from '../art';
import { animateCardDeal } from './cardAnimations';
import type { AnimationEvent } from '../app/anim_events';
import { animateExposureSpike, animateSealStamp } from './feedbackUtils';
import { prefersReducedMotion, readDurationMs, readEasing, safeAnimate } from './tokens';

export interface AnimationDirectorProps {
  /** Queue of animation events to play sequentially (pass a fresh array reference per batch) */
  events: readonly AnimationEvent[];
  /** Called once every event in the batch has finished playing */
  onDrained?: () => void;
  /** Optional callback notifying host whether user input is currently locked */
  onLockChange?: (locked: boolean) => void;
}

const BAND_LABELS: Record<'top' | 'middle' | 'bottom', { label: string; mult: string }> = {
  top: { label: '牌堆顶层', mult: '×1.5' },
  middle: { label: '牌堆中段', mult: '×1.0' },
  bottom: { label: '牌堆底层', mult: '×0.6' },
};

function eventDurationMs(ev: AnimationEvent): number {
  const normal = readDurationMs('normal');
  const slow = readDurationMs('slow');
  const ritual = readDurationMs('ritual');
  switch (ev.type) {
    case 'card_drawn':
      return slow + 120;
    case 'card_committed':
      return slow + 160;
    case 'dark_inserted':
      return ritual + 280;
    case 'exposure_delta':
      return slow + 220;
    case 'check_resolved':
      return ritual + 420;
    case 'month_advanced':
      return ritual + 300;
    case 'ending_reached':
      return ritual + 480;
    default:
      return normal;
  }
}

/**
 * 动效导演层：
 * - 顺序消费 AnimationEvent[] 队列，播放期间以透明全屏锁层拦截点击输入
 * - 覆盖发牌、落子盖印、暗牌穿插塞入、暴露脉冲震屏、检定指针揭晓、月度卷轴转场、结局水墨展开
 * - 严格遵守 prefers-reduced-motion（自动跳过阻塞动画并立即回调 onDrained）
 */
function bi(zh: string, en: string): string {
  return getLocale() === 'en' ? en : zh;
}

export const AnimationDirector: React.FC<AnimationDirectorProps> = ({
  events,
  onDrained,
  onLockChange,
}) => {
  const [queue, setQueue] = useState<AnimationEvent[]>([]);
  const [active, setActive] = useState<AnimationEvent | null>(null);
  const [checkNeedlePct, setCheckNeedlePct] = useState<number>(8);
  const [checkRevealed, setCheckRevealed] = useState<boolean>(false);

  const sealRef = useRef<HTMLDivElement | null>(null);
  const darkSlipRef = useRef<HTMLDivElement | null>(null);
  const lastBatchRef = useRef<readonly AnimationEvent[] | null>(null);
  const callbacksRef = useRef({ onDrained, onLockChange });
  callbacksRef.current = { onDrained, onLockChange };

  // Enqueue new non-empty batches
  useEffect(() => {
    if (events === lastBatchRef.current || events.length === 0) return;
    lastBatchRef.current = events;

    if (prefersReducedMotion()) {
      callbacksRef.current.onDrained?.();
      return;
    }

    setQueue((prev) => [...prev, ...events]);
  }, [events]);

  // Pop next event when idle
  useEffect(() => {
    if (active !== null) return;
    if (queue.length === 0) {
      callbacksRef.current.onLockChange?.(false);
      return;
    }
    const [head, ...rest] = queue;
    if (!head) return;
    setQueue(rest);
    setActive(head);
    callbacksRef.current.onLockChange?.(true);
  }, [active, queue]);

  // Execute active event choreography & advance timer
  useEffect(() => {
    if (!active) return;

    const dur = eventDurationMs(active);
    let midTimer: number | null = null;

    if (active.type === 'card_drawn') {
      const items = document.querySelectorAll<HTMLElement>('.fs-hand__item');
      items.forEach((node, idx) => animateCardDeal(node, idx));
    } else if (active.type === 'card_committed') {
      requestAnimationFrame(() => animateSealStamp(sealRef.current));
    } else if (active.type === 'dark_inserted') {
      requestAnimationFrame(() => {
        safeAnimate(
          darkSlipRef.current,
          [
            { opacity: 0, transform: 'translate3d(96px, -24px, 0) rotate(8deg) scale(1.06)' },
            { opacity: 1, transform: 'translate3d(18px, 0, 0) rotate(2deg) scale(1)', offset: 0.45 },
            { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg) scale(0.96)', offset: 0.8 },
            { opacity: 0.9, transform: 'translate3d(-12px, 0, 0) scale(0.92)' },
          ],
          {
            duration: readDurationMs('ritual'),
            easing: readEasing('ink'),
            fill: 'forwards',
          },
        );
      });
    } else if (active.type === 'exposure_delta' && active.delta > 0) {
      const screenEl = document.querySelector<HTMLElement>('.fs-screen') ?? document.body;
      animateExposureSpike(screenEl);
    } else if (active.type === 'check_resolved') {
      setCheckRevealed(false);
      setCheckNeedlePct(92);
      const targetRoll =
        active.roll ?? (active.success ? Math.max(4, active.rate - 14) : Math.min(97, active.rate + 16));
      requestAnimationFrame(() => {
        setCheckNeedlePct(targetRoll);
      });
      midTimer = window.setTimeout(() => {
        setCheckRevealed(true);
        requestAnimationFrame(() => animateSealStamp(sealRef.current));
      }, readDurationMs('ritual'));
    }

    const endTimer = window.setTimeout(() => {
      setActive(null);
      if (queue.length === 0) {
        callbacksRef.current.onLockChange?.(false);
        callbacksRef.current.onDrained?.();
      }
    }, dur);

    return () => {
      if (midTimer !== null) window.clearTimeout(midTimer);
      window.clearTimeout(endTimer);
    };
  }, [active, queue.length]);

  const drawEndingWash = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const tint =
        active?.type === 'ending_reached' && active.category === 'defeat' ? 'vermilion' : 'ink';
      renderInkWash(ctx, w, h, {
        seed: active?.type === 'ending_reached' ? active.endingId : 'ending-director',
        tint,
        darkGround: true,
        intensity: 0.95,
      });
    },
    [active],
  );

  if (!active) return null;

  const isExposureRise = active.type === 'exposure_delta' && active.delta > 0;

  return (
    <>
      {isExposureRise ? <div className="fs-director-vignette fs-director-vignette--exposure" aria-hidden="true" /> : null}

      {active.type === 'month_advanced' ? (
        <div className="fs-director-ink-curtain" role="status" aria-live="polite">
          <div className="fs-director-banner">
            <div className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.6 }}>
              MONTH {String(active.fromMonth).padStart(2, '0')} → {String(active.toMonth).padStart(2, '0')}
            </div>
            <div style={{ fontSize: '2.1rem', letterSpacing: '0.32em', fontWeight: 700 }}>
              第 {active.toMonth} 月
            </div>
            {active.stageLabel ? (
              <div style={{ fontSize: '0.86rem', opacity: 0.78, letterSpacing: '0.16em' }}>
                {active.stageLabel}
              </div>
            ) : null}
          </div>
        </div>
      ) : active.type === 'ending_reached' ? (
        <div className="fs-director-ink-curtain" role="status" aria-live="polite">
          <ProceduralCanvas
            cacheKey={`dir-end-${active.endingId}`}
            width={1600}
            height={900}
            draw={drawEndingWash}
            className="fs-screen__bg"
          />
          <div className="fs-director-banner" style={{ zIndex: 2 }}>
            <div className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.65 }}>
              FINAL CHAPTER // 终局既定
            </div>
            <div style={{ fontSize: '1.9rem', letterSpacing: '0.28em', fontWeight: 700 }}>
              {active.title ?? '千相终局'}
            </div>
          </div>
        </div>
      ) : (
        <div className="fs-director-lock" role="status" aria-live="polite">
          {active.type === 'card_committed' ? (
            <div className="fs-director-banner">
              <div ref={sealRef} className="fs-seal fs-seal--lg">
                落子
              </div>
              <div style={{ fontSize: '1.05rem', letterSpacing: '0.2em', fontWeight: 700 }}>
                {active.label ?? '行动已提交'}
              </div>
            </div>
          ) : null}

          {active.type === 'dark_inserted' ? (
            <div className="fs-dark-flash" aria-hidden="true" />
          ) : null}

          {active.type === 'dark_inserted' ? (
            <div className="fs-director-banner fs-director-banner--danger">
              <div className="fs-mono" style={{ fontSize: '0.7rem', color: 'var(--fs-vermilion)' }}>
                DARK INSERTION // {active.factionName ?? active.factionId}
              </div>
              <div style={{ fontSize: '1rem', letterSpacing: '0.16em', fontWeight: 700 }}>
                {bi(`暗牌「${active.cardTitle ?? '暗牌'}」穿插潜入`, `Dark card "${active.cardTitle ?? 'dark card'}" slips in`)}
              </div>
              <div className="fs-director-deck-track">
                {(['top', 'middle', 'bottom'] as const).map((pos) => {
                  const isTarget = active.position === pos;
                  return (
                    <div
                      key={pos}
                      ref={isTarget ? darkSlipRef : undefined}
                      className={`fs-director-deck-band${isTarget ? ' is-target' : ''}`}
                    >
                      <span>{BAND_LABELS[pos].label}</span>
                      <span>{BAND_LABELS[pos].mult}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {active.type === 'exposure_delta' ? (
            <div className={`fs-director-banner${isExposureRise ? ' fs-director-banner--danger' : ''}`}>
              <div className="fs-mono" style={{ fontSize: '0.7rem', opacity: 0.65 }}>
                EXPOSURE SHIFT
              </div>
              <div
                style={{
                  fontSize: '1.45rem',
                  fontWeight: 700,
                  letterSpacing: '0.18em',
                  color: isExposureRise ? 'var(--fs-vermilion)' : 'var(--fs-silk)',
                }}
              >
                暴露 {active.delta > 0 ? `+${active.delta}` : active.delta}
              </div>
              <div className="fs-mono" style={{ fontSize: '0.82rem', opacity: 0.78 }}>
                {active.before} → {active.after} / {active.max ?? 90}
              </div>
            </div>
          ) : null}

          {active.type === 'check_resolved' ? (
            <div className={`fs-director-banner${checkRevealed && !active.success ? ' fs-director-banner--danger' : ''}`}>
              <div className="fs-mono" style={{ fontSize: '0.7rem', opacity: 0.65 }}>
                CHECK // {active.attrName ?? '属性'} 成算 {active.rate}%
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, letterSpacing: '0.14em' }}>
                {active.label ?? '举措勘验'}
              </div>
              <div className="fs-check__bar-wrap" style={{ width: 290 }}>
                <div className="fs-check__zone-success" style={{ width: `${active.rate}%` }} />
                <div className="fs-check__needle" style={{ left: `${checkNeedlePct}%` }} />
              </div>
              {checkRevealed ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
                  <div
                    ref={sealRef}
                    className={`fs-seal fs-seal--sm${active.success ? ' fs-seal--outline' : ''}`}
                  >
                    {active.success ? '成' : '败'}
                  </div>
                  <span style={{ fontWeight: 700, letterSpacing: '0.14em' }}>
                    {active.success ? '此事已成' : '险象暗生'}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {active.type === 'card_drawn' ? (
            <div className="fs-director-banner" style={{ minWidth: 240, padding: '14px 26px' }}>
              <span style={{ letterSpacing: '0.18em', fontSize: '0.92rem' }}>
                {t('新入手牌 +')}{active.count ?? active.cardIds.length}
              </span>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
};
