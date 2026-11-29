/**
 * 人物立绘：8 张真图 + 「未画完的剪影」占位。
 *
 * 约定：图片放在 `public/img/portraits/<cardId>.jpg`（构建后 `dist/img/portraits/`）。
 * 找不到同名文件时，回落 `paintUnfinishedSilhouette` 的程序化剪影——这是有意的留白，
 * 不是缺图凑数；等真图到位，只替换同名文件即可，代码不用改。
 */
import type { CardArtFaction } from './cardIllustration';
import { hashSeed, mulberry32, type SeedInput } from './prng';

/** public 下的相对路径（file:// 离线也必须走相对路径） */
export const PORTRAIT_DIR = './img/portraits/';

/** 人物卡 ID → 立绘基名（不带扩展名）。新增人物时在这里登记一行即可。 */
const PORTRAIT_BASE: Readonly<Record<string, string>> = {
  'card.person.yiti.tie_shou': 'card.person.yiti.tie_shou',
  'card.person.yiti.a_ling': 'card.person.yiti.a_ling',
  'card.person.yiti.lao_ya': 'card.person.yiti.lao_ya',
  'card.person.jiulv.qing_chen': 'card.person.jiulv.qing_chen',
  'card.person.jiulv.shou_zhuo': 'card.person.jiulv.shou_zhuo',
  'card.person.jiulv.ming_jing': 'card.person.jiulv.ming_jing',
  'card.person.data_sanctum.ting_feng': 'card.person.data_sanctum.ting_feng',
  'card.person.data_sanctum.bai_zao': 'card.person.data_sanctum.bai_zao',
  // 陈九：从 3.0.png 抠出的剪影（透明 PNG），两种场景通用
  'card.person.data_sanctum.wu_ming': 'card.person.data_sanctum.wu_ming',
};

/** 立绘用途：scene = 人物页暗场（透明线稿），card = 卡面（原图） */
export type PortraitVariant = 'scene' | 'card' | 'thumb' | 'portrait';

/** 兼容旧引用：卡面用的文件名表 */
export const PORTRAIT_FILES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(PORTRAIT_BASE).map(([id, base]) => [
    id,
    base === 'card.person.data_sanctum.wu_ming' ? `${base}.png` : `${base}.jpg`,
  ]),
);

export function portraitUrl(cardId: string, variant: PortraitVariant = 'card'): string | null {
  const base = PORTRAIT_BASE[cardId];
  if (!base) return null;
  if (variant === 'scene') return `${PORTRAIT_DIR}${base}-art.png`;
  if (variant === 'thumb') return `${PORTRAIT_DIR}${base}-thumb.jpg`;
  if (variant === 'portrait') return `${PORTRAIT_DIR}${base}-portrait.jpg`;
  return `${PORTRAIT_DIR}${base}.jpg`;
}

const FACTION_TINT: Record<CardArtFaction, string> = {
  yiti: '#6E4B3A',
  jiulv: '#3F5B4C',
  data_sanctum: '#3A4A63',
  nantianmen: '#6A3030',
  neutral: '#4A4742',
};

/**
 * 未完成的剪影：肩膀以上一张侧脸轮廓，两三笔没画完的线，纸面留白。
 * 同一 cardId 永远画出同一张，便于玩家把它认成「这个人」而不是随机图。
 */
export function paintUnfinishedSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: { seed: SeedInput; faction?: CardArtFaction },
): void {
  const rnd = mulberry32(hashSeed(options.seed));
  const tint = FACTION_TINT[options.faction ?? 'neutral'];

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 纸底：淡淡一层暖灰，和外框留白衔接
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(244, 239, 228, 0.55)');
  bg.addColorStop(1, 'rgba(226, 216, 198, 0.7)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 半透明的未完成网格（草稿纸的横线）
  ctx.strokeStyle = 'rgba(60, 52, 44, 0.07)';
  ctx.lineWidth = 1;
  for (let y = 6; y < h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }

  const cx = w * (0.46 + rnd() * 0.08);
  const shoulderY = h * 0.78;
  const headR = Math.min(w, h) * (0.19 + rnd() * 0.02);

  // 肩膀 / 衣领
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.34, h);
  ctx.quadraticCurveTo(cx - w * 0.2, shoulderY - h * 0.06, cx, shoulderY - h * 0.1);
  ctx.quadraticCurveTo(cx + w * 0.2, shoulderY - h * 0.06, cx + w * 0.34, h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(46, 40, 34, 0.82)';
  ctx.fill();
  ctx.strokeStyle = tint;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 脖子
  ctx.fillStyle = 'rgba(46, 40, 34, 0.86)';
  ctx.fillRect(cx - headR * 0.32, shoulderY - h * 0.16, headR * 0.64, h * 0.1);

  // 头：先铺满墨，再用纸色削出侧脸——留出「没画完」的那一边
  ctx.beginPath();
  ctx.ellipse(cx, shoulderY - h * 0.16 - headR * 0.75, headR * 0.82, headR, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46, 40, 34, 0.9)';
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const wipe = ctx.createLinearGradient(cx, 0, w, 0);
  wipe.addColorStop(0, 'rgba(0,0,0,0)');
  wipe.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  wipe.addColorStop(1, 'rgba(0,0,0,0.95)');
  ctx.fillStyle = wipe;
  ctx.beginPath();
  ctx.ellipse(cx + headR * 0.25, shoulderY - h * 0.16 - headR * 0.7, headR * 1.2, headR * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 三笔没画完的轮廓线：一竖、一领、一肩
  const unfinished: Array<[number, number, number, number]> = [
    [cx - headR * 0.95, shoulderY - h * 0.3, cx - headR * 1.0, shoulderY + h * 0.02],
    [cx - w * 0.22, h * 0.86, cx - w * 0.06, h * 0.8],
    [cx + w * 0.16, h * 0.9, cx + w * 0.27, h * 0.84],
  ];
  ctx.strokeStyle = 'rgba(46, 40, 34, 0.5)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 4]);
  for (const [x1, y1, x2, y2] of unfinished) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 右下角一枚小印：「未竟」
  const sealSize = Math.max(12, Math.min(w, h) * 0.13);
  const sx = w - sealSize - 5;
  const sy = h - sealSize - 5;
  ctx.fillStyle = 'rgba(150, 44, 34, 0.72)';
  ctx.fillRect(sx, sy, sealSize, sealSize);
  ctx.fillStyle = 'rgba(246, 240, 226, 0.95)';
  ctx.font = `${Math.round(sealSize * 0.6)}px "Noto Serif SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('未', sx + sealSize / 2, sy + sealSize / 2 + 0.5);

  ctx.restore();
}
