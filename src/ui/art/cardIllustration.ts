import { mulberry32, type SeedInput } from './prng';

export type CardArtType =
  | 'action'
  | 'dark'
  | 'faction_face_up'
  | 'item'
  | 'person'
  | 'contact'
  | 'event'
  | 'empty';

export type CardArtFaction = 'yiti' | 'jiulv' | 'data_sanctum' | 'nantianmen' | 'neutral';

export interface CardIllustrationOptions {
  cardType: CardArtType;
  subtype?: string;
  faction?: CardArtFaction;
  seed: SeedInput;
}

/** Chisel-wobbled stroke for small woodblock illustrations. */
function carvedStroke(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
  jitter = 0.6,
): void {
  const mx = (x1 + x2) * 0.5 + (rng() - 0.5) * jitter;
  const my = (y1 + y2) * 0.5 + (rng() - 0.5) * jitter;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, my, x2, y2);
  ctx.stroke();
}

/** Clip and draw parallel/cross woodcut hatching lines inside a bounding region. */
function fillHatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleDeg: number,
  spacing: number,
  color: string,
  rng: () => number,
  cross = false,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const diag = Math.hypot(w, h) * 0.7;

  const pass = (deg: number, sp: number, lw: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    for (let ly = -diag; ly <= diag; ly += sp) {
      const w1 = (rng() - 0.5) * 0.9;
      ctx.beginPath();
      ctx.moveTo(-diag, ly + w1);
      ctx.lineTo(diag, ly - w1);
      ctx.stroke();
    }
    ctx.restore();
  };

  pass(angleDeg, spacing, 0.7);
  if (cross) pass(angleDeg + 82, spacing * 1.4, 0.55);
  ctx.restore();
}

/** Carved woodblock outer plate with subtle knife-chipped edges. */
function drawWoodcutPlate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  darkBg: boolean,
  rng: () => number,
): void {
  ctx.fillStyle = darkBg ? '#131214' : '#DCD2C0';
  ctx.fillRect(0, 0, w, h);

  // 微微起伏的木版木纹肌理
  ctx.strokeStyle = darkBg ? 'rgba(217, 210, 197, 0.055)' : 'rgba(43, 39, 36, 0.065)';
  ctx.lineWidth = 0.7;
  for (let y = 3; y < h - 2; y += 3.5) {
    const wave = (rng() - 0.5) * 2.2;
    ctx.beginPath();
    ctx.moveTo(2, y);
    ctx.bezierCurveTo(w * 0.35, y + wave, w * 0.68, y - wave, w - 2, y + (rng() - 0.5) * 1.2);
    ctx.stroke();
  }
}

function finishWoodcutBorder(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  darkBg: boolean,
  rng: () => number,
): void {
  // 刀刻粗糙内框（四边微抖 + 角落缺刻）
  ctx.save();
  ctx.strokeStyle = darkBg ? 'rgba(217, 210, 197, 0.52)' : 'rgba(43, 39, 36, 0.68)';
  ctx.lineWidth = 1.2;
  carvedStroke(ctx, 2.5, 2.5, w - 2.5, 2.5, rng, 0.7);
  carvedStroke(ctx, w - 2.5, 2.5, w - 2.5, h - 2.5, rng, 0.7);
  carvedStroke(ctx, w - 2.5, h - 2.5, 2.5, h - 2.5, rng, 0.7);
  carvedStroke(ctx, 2.5, h - 2.5, 2.5, 2.5, rng, 0.7);
  ctx.restore();
}

/**
 * 卡牌版画式插画生成器：每种卡型具备专属木刻构图、排线明暗、刀刻边缘与显著 seed 差异
 */
export function renderCardIllustration(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: CardIllustrationOptions,
): void {
  const { cardType, subtype = '', faction = 'neutral', seed } = options;
  const rng = mulberry32(`${cardType}:${subtype}:${faction}:${seed}`);
  const cx = w / 2;
  const cy = h / 2;

  // ==================== EMPTY ====================
  if (cardType === 'empty') {
    drawWoodcutPlate(ctx, w, h, false, rng);
    ctx.strokeStyle = 'rgba(43, 39, 36, 0.28)';
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.setLineDash([]);
    finishWoodcutBorder(ctx, w, h, false, rng);
    return;
  }

  // ==================== DARK（诡异符纹 + 墨溢 + 朱裂） ====================
  if (cardType === 'dark') {
    drawWoodcutPlate(ctx, w, h, true, rng);
    const motif = Math.floor(rng() * 4);

    // 底部与边缘暗墨溢流（不规则垂流）
    ctx.fillStyle = '#070708';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.16);
    for (let x = w; x >= 0; x -= 8) {
      const drip = h * (0.08 + rng() * 0.24 * (x % 16 === 0 ? 1.5 : 0.6));
      ctx.lineTo(x, drip);
    }
    ctx.closePath();
    ctx.fill();

    // 诡异朱红深处暗光
    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w, h) * 0.56);
    aura.addColorStop(0, 'rgba(166, 59, 42, 0.34)');
    aura.addColorStop(0.6, 'rgba(166, 59, 42, 0.08)');
    aura.addColorStop(1, 'rgba(12, 12, 14, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // 放射状刀刻暗排线
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.16)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rng() * 0.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 10);
      ctx.lineTo(cx + Math.cos(a) * w * 0.52, cy + Math.sin(a) * h * 0.52);
      ctx.stroke();
    }

    if (motif === 0) {
      // 1. 撕纸诡目（纵裂纸缝 + 竖瞳朱眼 + 眼睑排线）
      ctx.fillStyle = '#D9D2C5';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, cy);
      ctx.quadraticCurveTo(cx, cy - h * 0.34, w * 0.88, cy);
      ctx.quadraticCurveTo(cx, cy + h * 0.34, w * 0.12, cy);
      ctx.closePath();
      ctx.fill();
      fillHatch(ctx, w * 0.12, cy - h * 0.32, w * 0.76, h * 0.2, 22, 4, 'rgba(18,18,20,0.45)', rng);

      ctx.fillStyle = '#A63B2A';
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 2.4, h * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (motif === 1) {
      // 2. 焦翅诡蛾（对称木刻翅脉 + 朱红眼斑）
      ctx.fillStyle = '#D9D2C5';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 8);
        ctx.bezierCurveTo(cx + dir * 24, cy - 30, cx + dir * 48, cy - 16, cx + dir * 36, cy + 4);
        ctx.bezierCurveTo(cx + dir * 32, cy + 22, cx + dir * 14, cy + 26, cx, cy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 翅面排线与朱点
        ctx.strokeStyle = 'rgba(20,20,22,0.55)';
        carvedStroke(ctx, cx + dir * 6, cy - 4, cx + dir * 34, cy - 10, rng);
        carvedStroke(ctx, cx + dir * 6, cy + 2, cx + dir * 28, cy + 14, rng);
        ctx.fillStyle = '#A63B2A';
        ctx.beginPath();
        ctx.arc(cx + dir * 22, cy - 4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D9D2C5';
      }
      ctx.fillStyle = '#09090b';
      ctx.fillRect(cx - 3, cy - 16, 6, 34);
    } else if (motif === 2) {
      // 3. 裂壳假面（空洞木刻面具 + 纵贯朱红裂纹）
      ctx.fillStyle = '#D9D2C5';
      ctx.beginPath();
      ctx.moveTo(cx - 20, h * 0.16);
      ctx.quadraticCurveTo(cx, h * 0.08, cx + 20, h * 0.16);
      ctx.lineTo(cx + 17, h * 0.66);
      ctx.quadraticCurveTo(cx, h * 0.88, cx - 17, h * 0.66);
      ctx.closePath();
      ctx.fill();
      fillHatch(ctx, cx, h * 0.12, 22, h * 0.74, -30, 3.8, 'rgba(18,18,20,0.5)', rng, true);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(cx - 12, cy - 7, 8, 4);
      ctx.fillRect(cx + 4, cy - 7, 8, 4);
      ctx.strokeStyle = '#A63B2A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + 3, h * 0.12);
      ctx.lineTo(cx - 4, cy);
      ctx.lineTo(cx + 6, cy + 12);
      ctx.lineTo(cx - 2, h * 0.86);
      ctx.stroke();
    } else {
      // 4. 残碑朱符（倾斜石碑 + 诡符笔势 + 裂墨）
      ctx.fillStyle = '#242224';
      ctx.strokeStyle = 'rgba(217,210,197,0.68)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx - 18, h - 4);
      ctx.lineTo(cx - 14, h * 0.14);
      ctx.lineTo(cx + 16, h * 0.18);
      ctx.lineTo(cx + 20, h - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 诡异朱符
      ctx.strokeStyle = '#A63B2A';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(cx - 6, h * 0.26);
      ctx.lineTo(cx + 8, h * 0.26);
      ctx.moveTo(cx, h * 0.22);
      ctx.lineTo(cx - 7, h * 0.48);
      ctx.lineTo(cx + 8, h * 0.54);
      ctx.lineTo(cx - 3, h * 0.78);
      ctx.stroke();
    }

    finishWoodcutBorder(ctx, w, h, true, rng);
    return;
  }

  // ==================== PERSON / CONTACT（半身剪影 + 排线衣纹 + 背景窗格/竹影） ====================
  if (cardType === 'person' || cardType === 'contact') {
    drawWoodcutPlate(ctx, w, h, false, rng);
    const facing = rng() > 0.5 ? 1 : -1;
    const hatKind = Math.floor(rng() * 4);
    const bgKind = Math.floor(rng() * 3);

    // 1. 背景构图语汇（圆窗格 / 竹枝剪影 / 放射版画光）
    if (bgKind === 0) {
      // 古窗格子阴面排线
      ctx.strokeStyle = 'rgba(43, 39, 36, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(10, 8, w - 20, h - 16);
      for (let gx = 24; gx < w - 16; gx += 16) carvedStroke(ctx, gx, 8, gx, h - 8, rng, 0.3);
      for (let gy = 22; gy < h - 12; gy += 16) carvedStroke(ctx, 10, gy, w - 10, gy, rng, 0.3);
    } else if (bgKind === 1) {
      // 斜伸竹枝
      ctx.strokeStyle = 'rgba(43, 39, 36, 0.42)';
      ctx.lineWidth = 1.1;
      carvedStroke(ctx, w * 0.12, h * 0.85, w * 0.28, h * 0.14, rng);
      for (let b = 0; b < 4; b++) {
        const bx = w * (0.16 + b * 0.03);
        const by = h * (0.68 - b * 0.14);
        ctx.fillStyle = 'rgba(43, 39, 36, 0.5)';
        ctx.beginPath();
        ctx.ellipse(bx + 10, by - 4, 9, 2.2, -0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 人物背后的木刻光轮排线
      ctx.strokeStyle = 'rgba(43, 39, 36, 0.24)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI + (i / 15) * Math.PI;
        carvedStroke(ctx, cx, h * 0.72, cx + Math.cos(a) * w * 0.48, h * 0.72 + Math.sin(a) * h * 0.68, rng, 0.3);
      }
    }

    // 2. 人物半身袍服剪影（暗墨底 + 右侧白刀排线衣纹）
    ctx.save();
    ctx.fillStyle = '#1E1B19';
    ctx.beginPath();
    ctx.moveTo(cx - 38, h);
    ctx.quadraticCurveTo(cx - 34, h * 0.58, cx - 10, h * 0.52);
    ctx.lineTo(cx + 10, h * 0.52);
    ctx.quadraticCurveTo(cx + 34, h * 0.58, cx + 38, h);
    ctx.closePath();
    ctx.fill();

    // 交领白刀衣纹 + 排线明暗褶皱
    ctx.strokeStyle = '#DDD2C0';
    ctx.lineWidth = 1.25;
    carvedStroke(ctx, cx - 10 * facing, h * 0.54, cx + 9 * facing, h * 0.86, rng, 0.4);
    carvedStroke(ctx, cx + 8 * facing, h * 0.54, cx - 4 * facing, h * 0.74, rng, 0.4);
    ctx.strokeStyle = 'rgba(221, 210, 192, 0.5)';
    ctx.lineWidth = 0.75;
    for (let f = 0; f < 5; f++) {
      carvedStroke(ctx, cx + (12 + f * 4) * facing, h * (0.62 + f * 0.05), cx + (24 + f * 3) * facing, h * 0.98, rng, 0.4);
    }

    // 颈项与微侧头部轮廓（带受光亮边）
    ctx.fillStyle = '#1E1B19';
    ctx.fillRect(cx - 5, h * 0.44, 10, 10);
    ctx.beginPath();
    ctx.ellipse(cx + facing * 2, h * 0.33, 12.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 面部受光一侧白刀高光弧
    ctx.strokeStyle = '#E6DFD3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx + facing * 2, h * 0.33, 11, facing > 0 ? -0.9 : Math.PI - 0.6, facing > 0 ? 0.8 : Math.PI + 0.9);
    ctx.stroke();

    // 冠帽/发髻/斗笠差异化
    ctx.fillStyle = '#141211';
    if (hatKind === 0) {
      // 斗笠 + 笠面放射排线
      ctx.beginPath();
      ctx.moveTo(cx - 32, h * 0.28);
      ctx.quadraticCurveTo(cx, h * 0.06, cx + 32, h * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(221, 210, 192, 0.65)';
      ctx.lineWidth = 0.8;
      for (let k = -20; k <= 20; k += 8) carvedStroke(ctx, cx, h * 0.14, cx + k, h * 0.27, rng, 0.3);
    } else if (hatKind === 1) {
      // 文士巾帽 + 垂带
      ctx.fillRect(cx - 13, h * 0.16, 26, 9);
      ctx.fillRect(cx - 8, h * 0.1, 16, 7);
      ctx.strokeStyle = '#141211';
      ctx.lineWidth = 1.6;
      carvedStroke(ctx, cx - 12 * facing, h * 0.24, cx - 18 * facing, h * 0.56, rng);
    } else if (hatKind === 2) {
      // 发髻 + 朱红发簪
      ctx.beginPath();
      ctx.arc(cx - facing * 4, h * 0.16, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#A63B2A';
      ctx.lineWidth = 1.6;
      carvedStroke(ctx, cx - 18, h * 0.19, cx + 16, h * 0.13, rng, 0.2);
    } else {
      // 兜帽披风
      ctx.beginPath();
      ctx.moveTo(cx - 18, h * 0.54);
      ctx.quadraticCurveTo(cx - 20, h * 0.1, cx, h * 0.11);
      ctx.quadraticCurveTo(cx + 20, h * 0.1, cx + 18, h * 0.54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 人脉卡加石青信笺徽记，关键人物加朱红小印
    ctx.fillStyle = cardType === 'contact' ? '#4A6B72' : '#A63B2A';
    ctx.fillRect(w - 15, 7, 8, 8);
    finishWoodcutBorder(ctx, w, h, false, rng);
    return;
  }

  // ==================== FACTION FACE-UP（四大势力宏大建筑/标志木刻） ====================
  if (cardType === 'faction_face_up') {
    drawWoodcutPlate(ctx, w, h, true, rng);

    if (faction === 'yiti') {
      // 义体坊：炉烟工坊剪影 + 精密铜骨机械掌与斜排线蒸汽
      fillHatch(ctx, 4, 4, w - 8, h * 0.52, -32, 6, 'rgba(217,210,197,0.12)', rng);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(w * 0.1, h * 0.52, w * 0.8, h * 0.44);
      // 齿轮半轮从工坊后升起
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, h * 0.56, 24, Math.PI, 0);
      ctx.stroke();
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        carvedStroke(ctx, cx + Math.cos(a) * 20, h * 0.56 + Math.sin(a) * 20, cx + Math.cos(a) * 29, h * 0.56 + Math.sin(a) * 29, rng, 0.3);
      }
      // 义体指节线条
      ctx.strokeStyle = '#D4A96A';
      ctx.lineWidth = 1.2;
      carvedStroke(ctx, cx - 14, h * 0.88, cx - 8, h * 0.54, rng, 0.2);
      carvedStroke(ctx, cx, h * 0.88, cx, h * 0.46, rng, 0.2);
      carvedStroke(ctx, cx + 14, h * 0.88, cx + 8, h * 0.54, rng, 0.2);
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 3, h * 0.56 - 3, 6, 6);
    } else if (faction === 'jiulv') {
      // 旧律司：森严公堂大梁 + 垂悬铁天平与竹简排线
      fillHatch(ctx, 4, 4, w - 8, h - 8, 90, 8, 'rgba(217,210,197,0.1)', rng);
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.5;
      carvedStroke(ctx, w * 0.12, h * 0.2, w * 0.88, h * 0.2, rng, 0.4);
      carvedStroke(ctx, cx, h * 0.2, cx, h * 0.84, rng, 0.3);
      // 倾斜天平横杆
      const tilt = (rng() - 0.5) * 8;
      carvedStroke(ctx, w * 0.24, h * 0.38 - tilt, w * 0.76, h * 0.38 + tilt, rng, 0.3);
      ctx.lineWidth = 1;
      carvedStroke(ctx, w * 0.26, h * 0.38 - tilt, w * 0.26, h * 0.62 - tilt, rng, 0.2);
      carvedStroke(ctx, w * 0.74, h * 0.38 + tilt, w * 0.74, h * 0.62 + tilt, rng, 0.2);
      ctx.fillStyle = '#D9D2C5';
      ctx.fillRect(w * 0.18, h * 0.62 - tilt, 18, 5);
      ctx.fillRect(w * 0.66, h * 0.62 + tilt, 18, 5);
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 4, h * 0.33, 8, 8);
    } else if (faction === 'data_sanctum') {
      // 数据圣所：穹顶密阁 + 垂落星轨石青光柱 + 密文刻石
      const beam = ctx.createLinearGradient(cx, 0, cx, h);
      beam.addColorStop(0, 'rgba(106, 143, 151, 0.35)');
      beam.addColorStop(1, 'rgba(18, 18, 20, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - 14, 0);
      ctx.lineTo(cx + 14, 0);
      ctx.lineTo(cx + 42, h);
      ctx.lineTo(cx - 42, h);
      ctx.closePath();
      ctx.fill();

      // 重檐密塔剪影
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#6A8F97';
      ctx.lineWidth = 1.2;
      for (let tier = 0; tier < 3; tier++) {
        const ty = h * (0.3 + tier * 0.2);
        const tw = 24 + tier * 14;
        ctx.beginPath();
        ctx.moveTo(cx - tw, ty + 8);
        ctx.lineTo(cx - tw * 0.72, ty);
        ctx.lineTo(cx + tw * 0.72, ty);
        ctx.lineTo(cx + tw, ty + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(217, 210, 197, 0.55)';
      carvedStroke(ctx, cx, h * 0.12, cx, h * 0.28, rng, 0.2);
    } else {
      // 南天门：穿云重檐天门高耸雾带之上 + 正中朱红天目印
      const mist = ctx.createLinearGradient(0, h * 0.6, 0, h);
      mist.addColorStop(0, 'rgba(217,210,197,0)');
      mist.addColorStop(0.55, 'rgba(217,210,197,0.22)');
      mist.addColorStop(1, 'rgba(16,16,18,0.85)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);

      // 放射云天刻线
      fillHatch(ctx, 4, 4, w - 8, h * 0.55, 0, 5.5, 'rgba(217,210,197,0.12)', rng);

      ctx.fillStyle = '#0a0a0c';
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.3;
      // 门柱
      ctx.fillRect(cx - 24, h * 0.42, 7, h * 0.54);
      ctx.fillRect(cx + 17, h * 0.42, 7, h * 0.54);
      ctx.strokeRect(cx - 24, h * 0.42, 7, h * 0.54);
      ctx.strokeRect(cx + 17, h * 0.42, 7, h * 0.54);
      // 双层飞檐
      ctx.beginPath();
      ctx.moveTo(cx - 46, h * 0.36);
      ctx.quadraticCurveTo(cx, h * 0.12, cx + 46, h * 0.36);
      ctx.lineTo(cx + 32, h * 0.45);
      ctx.lineTo(cx - 32, h * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 5, h * 0.5, 10, 10);
    }

    finishWoodcutBorder(ctx, w, h, true, rng);
    return;
  }

  // ==================== ITEM（静物木刻：符箓 / 义体算片 / 宗器 / 器物匣） ====================
  if (cardType === 'item') {
    drawWoodcutPlate(ctx, w, h, false, rng);
    // 暗桌底面排线衬托静物
    fillHatch(ctx, 4, h * 0.64, w - 8, h * 0.32, 12, 4, 'rgba(43,39,36,0.28)', rng, true);

    if (subtype === 'charm') {
      // 飘摇朱符 + 袅袅香烟线
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rng() - 0.5) * 0.18);
      ctx.fillStyle = '#1E1B19';
      ctx.fillRect(-14, -28, 30, 56);
      ctx.fillStyle = '#DFCFAF';
      ctx.strokeStyle = '#1E1B19';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-16, -30, 28, 56);
      ctx.strokeRect(-16, -30, 28, 56);
      // 符头三勾与朱砂敕令笔势
      ctx.strokeStyle = '#A63B2A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -18);
      ctx.lineTo(6, -18);
      ctx.moveTo(-1, -22);
      ctx.lineTo(-1, 18);
      ctx.moveTo(-9, -8);
      ctx.quadraticCurveTo(6, -2, -7, 6);
      ctx.quadraticCurveTo(7, 12, -4, 18);
      ctx.stroke();
      ctx.restore();
    } else if (subtype === 'chip') {
      // 铜骨算片/机括关节静物木刻
      ctx.fillStyle = '#1E1B19';
      ctx.fillRect(cx - 26, cy - 20, 52, 40);
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(cx - 22, cy - 16, 44, 32);
      // 内部蚀刻星算纹
      ctx.strokeStyle = '#6A8F97';
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = -18; i <= 18; i += 9) {
        ctx.strokeStyle = '#D4A96A';
        carvedStroke(ctx, cx + i, cy - 25, cx + i, cy - 20, rng, 0.2);
        carvedStroke(ctx, cx + i, cy + 20, cx + i, cy + 25, rng, 0.2);
      }
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
    } else {
      // 漆木封匣 + 垂带火漆朱印
      ctx.fillStyle = '#24201D';
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy - 8);
      ctx.lineTo(cx - 18, cy - 20);
      ctx.lineTo(cx + 30, cy - 20);
      ctx.lineTo(cx + 18, cy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1A1715';
      ctx.fillRect(cx - 30, cy - 8, 48, 28);
      ctx.strokeStyle = '#E6DFD3';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 30, cy - 8, 48, 28);
      // 盒盖亮脊与朱红封条
      carvedStroke(ctx, cx - 30, cy - 8, cx - 18, cy - 20, rng, 0.3);
      carvedStroke(ctx, cx - 18, cy - 20, cx + 30, cy - 20, rng, 0.3);
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 10, cy - 14, 9, 26);
    }

    finishWoodcutBorder(ctx, w, h, false, rng);
    return;
  }

  // ==================== EVENT（事件危机木刻：雨夜巡城 / 火焚卷宗 / 孤鸦枯枝） ====================
  if (cardType === 'event') {
    drawWoodcutPlate(ctx, w, h, true, rng);
    const kind = Math.floor(rng() * 3);
    // 斜雨刀痕
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.24)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 24; i++) {
      const rx = rng() * w;
      const ry = rng() * h;
      carvedStroke(ctx, rx, ry, rx - 8, ry + 18, rng, 0.3);
    }
    if (kind === 0) {
      // 长戈灯笼巡城剪影
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.4;
      carvedStroke(ctx, w * 0.28, h, w * 0.36, h * 0.14, rng, 0.4);
      carvedStroke(ctx, w * 0.68, h, w * 0.62, h * 0.18, rng, 0.4);
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx - 6, h * 0.42, 12, 18);
    } else if (kind === 1) {
      // 日蚀悬于重檐之上
      ctx.fillStyle = '#A63B2A';
      ctx.beginPath();
      ctx.arc(cx, h * 0.34, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#131214';
      ctx.beginPath();
      ctx.arc(cx + 3, h * 0.34, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.22, h * 0.66);
      ctx.lineTo(w * 0.54, h * 0.72);
      ctx.lineTo(w * 0.82, h * 0.58);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    } else {
      // 枯枝栖鸦
      ctx.strokeStyle = '#D9D2C5';
      ctx.lineWidth = 1.8;
      carvedStroke(ctx, 4, h * 0.72, w - 8, h * 0.44, rng, 1.2);
      ctx.fillStyle = '#070709';
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.46, 13, 8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(cx + 8, h * 0.42, 3, 3);
    }
    finishWoodcutBorder(ctx, w, h, true, rng);
    return;
  }

  // ==================== ACTION（行动：屋檐街巷透视 / 孤亭残月 / 夜案卷宗 / 渡口孤舟） ====================
  drawWoodcutPlate(ctx, w, h, false, rng);
  const scene = Math.floor(rng() * 4);

  if (scene === 0) {
    // 1. 屋檐与深巷透视木刻（左右重檐压暗 + 石板透视 + 悬灯朱点）
    fillHatch(ctx, 4, 4, w - 8, h * 0.45, 0, 5, 'rgba(43,39,36,0.16)', rng);
    ctx.fillStyle = '#1E1B19';
    // 左侧飞檐墙体
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.46, h * 0.44);
    ctx.lineTo(w * 0.36, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // 右侧重檐
    ctx.beginPath();
    ctx.moveTo(w, h * 0.14);
    ctx.lineTo(w * 0.6, h * 0.48);
    ctx.lineTo(w * 0.68, h);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // 巷底石板排线与孤灯
    ctx.strokeStyle = '#2B2724';
    ctx.lineWidth = 0.9;
    for (let y = h * 0.56; y < h - 4; y += 7) {
      carvedStroke(ctx, w * 0.38, y, w * 0.64, y, rng, 0.5);
    }
    ctx.fillStyle = '#A63B2A';
    ctx.fillRect(w * 0.5 - 3.5, h * 0.34, 7, 10);
  } else if (scene === 1) {
    // 2. 孤亭残月与远山排线
    fillHatch(ctx, 4, 4, w - 8, h * 0.55, -24, 5.5, 'rgba(43,39,36,0.18)', rng);
    // 残月留白
    ctx.fillStyle = '#ECE5D8';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.28, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2B2724';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // 暗墨远山与亭台
    ctx.fillStyle = '#24201D';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.25, h * 0.54);
    ctx.lineTo(w * 0.58, h * 0.66);
    ctx.lineTo(w, h * 0.48);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    // 小亭飞檐
    ctx.fillStyle = '#141211';
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.52);
    ctx.quadraticCurveTo(w * 0.26, h * 0.34, w * 0.38, h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#A63B2A';
    ctx.fillRect(w * 0.245, h * 0.54, 4, 6);
  } else if (scene === 2) {
    // 3. 夜案孤灯与摊开卷宗
    fillHatch(ctx, 4, 4, w - 8, h * 0.44, 42, 4.5, 'rgba(43,39,36,0.34)', rng, true);
    ctx.fillStyle = '#ECE5D8';
    ctx.strokeStyle = '#1E1B19';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.86);
    ctx.lineTo(w * 0.26, h * 0.34);
    ctx.lineTo(w * 0.84, h * 0.38);
    ctx.lineTo(w * 0.76, h * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 卷宗竖行墨字刻线 + 案角朱印
    ctx.strokeStyle = 'rgba(43,39,36,0.65)';
    ctx.lineWidth = 0.85;
    for (let x = w * 0.34; x <= w * 0.72; x += 9) {
      carvedStroke(ctx, x, h * 0.44, x - 3, h * 0.76, rng, 0.3);
    }
    ctx.fillStyle = '#A63B2A';
    ctx.fillRect(w * 0.28, h * 0.68, 7, 7);
  } else {
    // 4. 野渡孤舟与芦苇水纹
    fillHatch(ctx, 4, h * 0.56, w - 8, h * 0.4, 2, 4.5, 'rgba(43,39,36,0.32)', rng);
    // 乌篷船剪影
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.62);
    ctx.quadraticCurveTo(w * 0.52, h * 0.74, w * 0.82, h * 0.58);
    ctx.lineTo(w * 0.7, h * 0.68);
    ctx.lineTo(w * 0.28, h * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.48, h * 0.62, 12, Math.PI, 0);
    ctx.fill();
    // 船头灯火一点朱
    ctx.fillStyle = '#A63B2A';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.55, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // 左岸芦苇
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.1;
    for (let r = 0; r < 5; r++) {
      carvedStroke(ctx, 10 + r * 5, h, 14 + r * 7, h * (0.28 + rng() * 0.26), rng, 0.6);
    }
  }

  finishWoodcutBorder(ctx, w, h, false, rng);
}
