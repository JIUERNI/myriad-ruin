import { mulberry32, type SeedInput } from './prng';

export type BurnedCardVariant = 'front' | 'back' | 'bursted';

export interface BurnedCardOptions {
  seed?: SeedInput;
  variant?: BurnedCardVariant;
  sealChar?: string;
}

function drawBurnedPaperFront(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
): void {
  ctx.clearRect(0, 0, w, h);

  // 不规则烧焦边缘路径
  ctx.save();
  ctx.beginPath();
  const pad = Math.max(7, Math.min(w, h) * 0.068);
  const step = Math.max(6, Math.round(w / 18));
  ctx.moveTo(pad, pad);
  for (let x = pad; x <= w - pad; x += step) ctx.lineTo(x, pad + (rng() - 0.5) * 4);
  for (let y = pad; y <= h - pad; y += step) ctx.lineTo(w - pad + (rng() - 0.5) * 4, y);
  for (let x = w - pad; x >= pad; x -= step) ctx.lineTo(x, h - pad + (rng() - 0.5) * 4);
  for (let y = h - pad; y >= pad; y -= step) ctx.lineTo(pad + (rng() - 0.5) * 4, y);
  ctx.closePath();

  // 焦边外晕 + 泛黄旧纸底
  ctx.shadowColor = 'rgba(18, 10, 4, 0.95)';
  ctx.shadowBlur = 11;
  ctx.fillStyle = '#D8C6A2';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.clip();

  // 焦黑内边渐变
  const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, Math.max(w, h) * 0.64);
  g.addColorStop(0, 'rgba(216,198,162,0)');
  g.addColorStop(0.7, 'rgba(140,90,60,0.36)');
  g.addColorStop(1, 'rgba(25,15,8,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 纸面微折痕与墨渍
  ctx.strokeStyle = 'rgba(43,39,36,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * (0.44 + (rng() - 0.5) * 0.06), 0);
  ctx.lineTo(w * (0.48 + (rng() - 0.5) * 0.06), h);
  ctx.moveTo(0, h * (0.54 + (rng() - 0.5) * 0.06));
  ctx.lineTo(w, h * (0.52 + (rng() - 0.5) * 0.06));
  ctx.stroke();

  const grainCount = Math.round((w * h) / 160);
  for (let i = 0; i < grainCount; i++) {
    ctx.fillStyle = 'rgba(43,39,36,0.08)';
    ctx.fillRect(rng() * w, rng() * h, 1.2, 1.2);
  }

  // 右下角一枚小朱印
  const sealSize = Math.max(10, Math.round(w * 0.085));
  ctx.fillStyle = '#A63B2A';
  ctx.fillRect(w - pad - sealSize - 6, h - pad - sealSize - 6, sealSize, sealSize);
  ctx.restore();
}

function drawBurnedCardBack(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sealChar: string,
): void {
  ctx.clearRect(0, 0, w, h);
  const pad = 6;
  ctx.fillStyle = '#1c1a19';
  ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

  // 细织纹
  for (let y = pad; y < h - pad; y += 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    ctx.fillRect(pad, y, w - pad * 2, 1);
  }

  // 双回纹线框
  ctx.strokeStyle = 'rgba(217,210,197,0.44)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 4, pad + 4, w - (pad + 4) * 2, h - (pad + 4) * 2);
  ctx.strokeStyle = 'rgba(217,210,197,0.22)';
  ctx.strokeRect(pad + 8, pad + 8, w - (pad + 8) * 2, h - (pad + 8) * 2);

  // 居中几何印纹与篆字
  const cx = w / 2;
  const cy = h / 2;
  ctx.strokeStyle = 'rgba(217,210,197,0.5)';
  ctx.strokeRect(cx - 19, cy - 19, 38, 38);
  ctx.strokeRect(cx - 14, cy - 14, 28, 28);
  ctx.fillStyle = 'rgba(217,210,197,0.72)';
  ctx.font = '700 16px "Noto Serif SC", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sealChar, cx, cy + 1);
}

/**
 * 焦边旧纸卡牌渲染器（支持 Front / Back / Bursted 撕裂态）
 */
export function renderBurnedCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: BurnedCardOptions = {},
): void {
  const { seed = 505, variant = 'front', sealChar = '繁' } = options;
  if (variant === 'back') {
    drawBurnedCardBack(ctx, w, h, sealChar);
    return;
  }

  const rng = mulberry32(seed);
  drawBurnedPaperFront(ctx, w, h, rng);

  if (variant === 'bursted') {
    // 中央纵贯撕裂烧毁黑缝
    ctx.save();
    ctx.beginPath();
    let cx = w * 0.5;
    ctx.moveTo(cx - 5, 0);
    for (let y = 12; y <= h; y += 14) {
      cx = w * 0.5 + (rng() - 0.5) * 14;
      ctx.lineTo(cx - 5 - rng() * 5, y);
    }
    for (let y = h; y >= 0; y -= 14) {
      cx = w * 0.5 + (rng() - 0.5) * 14;
      ctx.lineTo(cx + 5 + rng() * 5, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0e0d0d';
    ctx.shadowColor = '#2B180E';
    ctx.shadowBlur = 8;
    ctx.fill();

    // 裂缝边缘赭红余烬
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(166, 59, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}
