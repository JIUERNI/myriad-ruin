import { readDurationMs, readEasing, safeAnimate } from './tokens';

/**
 * 发牌入场动效（按索引错峰从牌库侧滑入并转正）
 */
export function animateCardDeal(
  el: HTMLElement | null | undefined,
  index = 0,
  from: { x?: number; y?: number; rotateDeg?: number } = {},
): Animation | null {
  const dx = from.x ?? -120;
  const dy = from.y ?? 42;
  const rot = from.rotateDeg ?? -8;
  return safeAnimate(
    el,
    [
      { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.88)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' },
    ],
    {
      duration: readDurationMs('slow'),
      delay: index * 65,
      easing: readEasing('ink'),
      fill: 'backwards',
    },
  );
}

/**
 * 翻牌动效（沿 Y 轴收束 → 中点切换正背面 → 展开）
 */
export async function animateCardFlip(
  el: HTMLElement | null | undefined,
  onMidpoint?: () => void,
): Promise<void> {
  if (!el) {
    onMidpoint?.();
    return;
  }
  const half = Math.max(1, Math.round(readDurationMs('normal') * 0.55));
  const ease = readEasing('standard');

  const first = safeAnimate(
    el,
    [
      { transform: 'perspective(800px) rotateY(0deg) scale(1)' },
      { transform: 'perspective(800px) rotateY(90deg) scale(1.03)' },
    ],
    { duration: half, easing: ease, fill: 'forwards' },
  );
  if (first) {
    await first.finished.catch(() => undefined);
  }
  onMidpoint?.();
  const second = safeAnimate(
    el,
    [
      { transform: 'perspective(800px) rotateY(-90deg) scale(1.03)' },
      { transform: 'perspective(800px) rotateY(0deg) scale(1)' },
    ],
    { duration: half, easing: ease, fill: 'forwards' },
  );
  if (second) {
    await second.finished.catch(() => undefined);
    second.cancel();
  }
  first?.cancel();
}

/**
 * 弃牌 / 烧毁离场动效
 */
export function animateCardDiscard(
  el: HTMLElement | null | undefined,
  to: { x?: number; y?: number; rotateDeg?: number } = {},
): Animation | null {
  const dx = to.x ?? 110;
  const dy = to.y ?? 36;
  const rot = to.rotateDeg ?? 10;
  return safeAnimate(
    el,
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', filter: 'brightness(1)' },
      { opacity: 0.7, transform: `translate3d(${dx * 0.45}px, ${dy * 0.45}px, 0) rotate(${rot * 0.5}deg) scale(0.95)`, filter: 'brightness(0.75)' },
      { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg) scale(0.84)`, filter: 'brightness(0.35)' },
    ],
    {
      duration: readDurationMs('slow'),
      easing: readEasing('ink'),
      fill: 'forwards',
    },
  );
}

/**
 * 牌堆洗牌交错动效（多张卡牌短促交错聚拢再散开）
 */
export function animateDeckShuffle(elements: Array<HTMLElement | null | undefined>): Animation[] {
  const dur = readDurationMs('slow');
  const ease = readEasing('standard');
  const anims: Animation[] = [];
  elements.forEach((el, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    const anim = safeAnimate(
      el,
      [
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        { transform: `translate3d(${dir * 26}px, -8px, 0) rotate(${dir * 4}deg)` },
        { transform: `translate3d(${-dir * 10}px, 2px, 0) rotate(${-dir * 1.5}deg)` },
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
      ],
      {
        duration: dur,
        delay: idx * 35,
        easing: ease,
      },
    );
    if (anim) anims.push(anim);
  });
  return anims;
}

export type StageFeedbackPhase = 'select' | 'stage' | 'commit' | 'reject';

/**
 * 选中 → 暂存 → 提交 / 拒绝 的三段核心手牌落子反馈
 */
export function animateStageFeedback(
  el: HTMLElement | null | undefined,
  phase: StageFeedbackPhase,
): Animation | null {
  if (phase === 'select') {
    return safeAnimate(
      el,
      [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(0, -10px, 0)' },
        { transform: 'translate3d(0, -6px, 0)' },
      ],
      { duration: readDurationMs('fast'), easing: readEasing('standard') },
    );
  }
  if (phase === 'stage') {
    return safeAnimate(
      el,
      [
        { transform: 'scale(1.04)', boxShadow: '0 0 0 1px rgba(212, 169, 106, 0.8)' },
        { transform: 'scale(0.985)', boxShadow: '0 0 14px rgba(212, 169, 106, 0.35)' },
        { transform: 'scale(1)', boxShadow: 'none' },
      ],
      { duration: readDurationMs('normal'), easing: readEasing('standard') },
    );
  }
  if (phase === 'commit') {
    return safeAnimate(
      el,
      [
        { transform: 'scale(1)', filter: 'brightness(1)' },
        { transform: 'scale(0.96)', filter: 'brightness(1.22)' },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ],
      { duration: readDurationMs('normal'), easing: readEasing('stamp') },
    );
  }
  // reject: 水平微震提示不可放置
  return safeAnimate(
    el,
    [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(-7px, 0, 0)' },
      { transform: 'translate3d(6px, 0, 0)' },
      { transform: 'translate3d(-4px, 0, 0)' },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    { duration: readDurationMs('normal'), easing: readEasing('standard') },
  );
}
