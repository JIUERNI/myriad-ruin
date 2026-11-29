import { mulberry32, type SeedInput } from './prng';

export interface WovenBackdropOptions {
  seed?: SeedInput;
  baseColor?: string;
  beamOriginX?: number;
  beamOriginY?: number;
  beamIntensity?: number;
  grainDensity?: number;
}

/**
 * 暗绢经纬纹理 + 左上微冷阴天光柱 + 极细旧布微尘
 */
export function paintDarkWovenBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: WovenBackdropOptions = {},
): void {
  const {
    seed = 2026,
    baseColor = '#101012',
    beamOriginX = 0.37,
    beamOriginY = 0.08,
    beamIntensity = 0.32,
    grainDensity = 1200,
  } = options;
  const rng = mulberry32(seed);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // 左上阴天冷光柱
  ctx.save();
  const beam = ctx.createRadialGradient(
    w * beamOriginX,
    h * beamOriginY,
    Math.min(w, h) * 0.03,
    w * (beamOriginX + 0.05),
    h * (beamOriginY + 0.16),
    Math.max(w, h) * 0.44,
  );
  beam.addColorStop(0, `rgba(217, 210, 197, ${beamIntensity})`);
  beam.addColorStop(0.45, `rgba(217, 210, 197, ${beamIntensity * 0.28})`);
  beam.addColorStop(1, 'rgba(16, 16, 18, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 细密深色绢布经纬线
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.024)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, 0, 1, h);
  }

  // 织布纤维与微尘
  const count = Math.round((grainDensity * w * h) / (1280 * 720));
  ctx.fillStyle = 'rgba(217, 210, 197, 0.032)';
  for (let i = 0; i < count; i++) {
    ctx.fillRect(rng() * w, rng() * h, 1, 1);
  }
}

export interface InkWashOptions {
  seed?: SeedInput;
  tint?: 'ink' | 'vermilion' | 'azurite';
  intensity?: number;
  /** Default false (aged xuan paper ground shows true sumi-e pooling); true for dark silk */
  darkGround?: boolean;
}

/** Generate an organically deformed closed polygon via iterative midpoint displacement. */
function makeOrganicBlob(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rng: () => number,
  iterations = 4,
): [number, number][] {
  let pts: [number, number][] = [];
  const baseCount = 9;
  const phase = rng() * Math.PI * 2;
  for (let i = 0; i < baseCount; i++) {
    const a = phase + (i / baseCount) * Math.PI * 2;
    const radial = 0.72 + rng() * 0.56;
    pts.push([cx + Math.cos(a) * rx * radial, cy + Math.sin(a) * ry * radial]);
  }

  for (let iter = 0; iter < iterations; iter++) {
    const next: [number, number][] = [];
    const dispScale = 0.24 / (iter + 1);
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i]!;
      const p2 = pts[(i + 1) % pts.length]!;
      next.push(p1);
      const mx = (p1[0] + p2[0]) * 0.5;
      const my = (p1[1] + p2[1]) * 0.5;
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      const len = Math.hypot(dx, dy);
      // Push midpoint along outward normal + subtle tangent drift
      const nx = len > 0 ? -dy / len : 0;
      const ny = len > 0 ? dx / len : 0;
      const shift = (rng() - 0.45) * len * dispScale * 2.2;
      next.push([mx + nx * shift, my + ny * shift]);
    }
    pts = next;
  }
  return pts;
}

function traceSmoothPolygon(ctx: CanvasRenderingContext2D, pts: [number, number][]): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  const last = pts[pts.length - 1]!;
  const first = pts[0]!;
  ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i]!;
    const nxt = pts[(i + 1) % pts.length]!;
    ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + nxt[0]) * 0.5, (cur[1] + nxt[1]) * 0.5);
  }
  ctx.closePath();
}

/**
 * 真正的水墨晕染（无条纹伪影）：
 * 多层分形不规则湿墨扩散 + 边缘积墨加深 + 枯笔飞白多丝扫掠 + 宣纸纤维微渗
 */
export function renderInkWash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: InkWashOptions = {},
): void {
  const { seed = 'ink-wash', tint = 'ink', intensity = 0.85, darkGround = false } = options;
  const rng = mulberry32(seed);

  ctx.clearRect(0, 0, w, h);

  // 宣纸或暗绢底
  if (darkGround) {
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, w, h);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#E4DDD0');
    bgGrad.addColorStop(1, '#D1C7B6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 宣纸隐约自然纤维（极淡短弯曲纤维，无规则横纹）
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 96, 78, 0.08)';
    ctx.lineWidth = 0.65;
    for (let i = 0; i < 42; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const fa = rng() * Math.PI * 2;
      const fl = 6 + rng() * 14;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(
        fx + Math.cos(fa + 0.4) * fl * 0.5,
        fy + Math.sin(fa + 0.4) * fl * 0.5,
        fx + Math.cos(fa) * fl,
        fy + Math.sin(fa) * fl,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  const pigment =
    tint === 'vermilion'
      ? { body: '154, 50, 36', edge: '110, 26, 18', deep: '88, 20, 14' }
      : tint === 'azurite'
        ? { body: '58, 92, 100', edge: '34, 62, 70', deep: '24, 46, 54' }
        : darkGround
          ? { body: '198, 190, 176', edge: '225, 218, 204', deep: '152, 145, 134' }
          : { body: '36, 33, 31', edge: '18, 16, 15', deep: '12, 11, 10' };

  const cx = w * (0.46 + (rng() - 0.5) * 0.14);
  const cy = h * (0.5 + (rng() - 0.5) * 0.12);
  const baseRx = w * 0.34;
  const baseRy = h * 0.34;

  // 1. 多层不规则湿墨晕散 + 边缘积墨（Cauliflower / Backrun pooling）
  const blobCount = 14;
  for (let b = 0; b < blobCount; b++) {
    const ox = cx + (rng() - 0.5) * baseRx * 0.72;
    const oy = cy + (rng() - 0.5) * baseRy * 0.64;
    const rx = baseRx * (0.32 + rng() * 0.62);
    const ry = baseRy * (0.3 + rng() * 0.58);
    const poly = makeOrganicBlob(ox, oy, rx, ry, rng, 3);

    // 柔和内部渗化（中央稍淡、边缘积墨更浓）
    const grad = ctx.createRadialGradient(ox, oy, Math.min(rx, ry) * 0.12, ox, oy, Math.max(rx, ry) * 1.15);
    const baseA = (0.045 + rng() * 0.06) * intensity;
    grad.addColorStop(0, `rgba(${pigment.body}, ${(baseA * 0.75).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(${pigment.body}, ${(baseA * 1.05).toFixed(3)})`);
    grad.addColorStop(0.92, `rgba(${pigment.edge}, ${(baseA * 1.85).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${pigment.edge}, 0)`);

    ctx.save();
    traceSmoothPolygon(ctx, poly);
    ctx.fillStyle = grad;
    ctx.fill();

    // 关键：边缘积墨水痕细线（仅部分湿润层带有浓缩边缘）
    if (b % 3 === 0) {
      ctx.strokeStyle = `rgba(${pigment.edge}, ${(0.18 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.1 + rng() * 0.9;
      ctx.stroke();
    }

    // 宣纸纤维沿墨缘微小毛细渗出
    if (b < 4) {
      ctx.strokeStyle = `rgba(${pigment.body}, ${(0.11 * intensity).toFixed(3)})`;
      ctx.lineWidth = 0.6;
      for (let k = 0; k < poly.length; k += 5) {
        const [px, py] = poly[k]!;
        const ang = Math.atan2(py - oy, px - ox) + (rng() - 0.5) * 0.6;
        const len = 3 + rng() * 7;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 2. 浓墨核心焦墨块（压出主体墨韵重心）
  const corePoly = makeOrganicBlob(cx - baseRx * 0.08, cy + baseRy * 0.04, baseRx * 0.36, baseRy * 0.3, rng, 3);
  ctx.save();
  traceSmoothPolygon(ctx, corePoly);
  ctx.fillStyle = `rgba(${pigment.deep}, ${(0.34 * intensity).toFixed(3)})`;
  ctx.fill();
  ctx.restore();

  // 3. 枯笔飞白（18 根分叉笔毫沿 S 形大笔势掠过，中途断续留白）
  ctx.save();
  const startX = w * (0.1 + rng() * 0.1);
  const startY = h * (0.62 + (rng() - 0.5) * 0.24);
  const ctrlX = w * 0.48;
  const ctrlY = h * (0.28 + (rng() - 0.5) * 0.24);
  const endX = w * (0.86 + rng() * 0.08);
  const endY = h * (0.42 + (rng() - 0.5) * 0.26);

  const bristles = 18;
  for (let i = 0; i < bristles; i++) {
    const spread = ((i / (bristles - 1)) - 0.5) * 18;
    const steps = 26;
    ctx.strokeStyle = `rgba(${pigment.deep}, ${((0.14 + rng() * 0.28) * intensity).toFixed(3)})`;
    ctx.lineWidth = 0.65 + rng() * 1.15;
    let penDown = false;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      // Quadratic Bezier point
      const mt = 1 - t;
      const bx = mt * mt * startX + 2 * mt * t * ctrlX + t * t * endX;
      const by = mt * mt * startY + 2 * mt * t * ctrlY + t * t * endY + spread * (0.7 + t * 0.6);
      // 末端与边缘笔毫更易出现飞白断笔
      const skipChance = 0.12 + t * 0.42 + Math.abs(spread) * 0.025;
      if (rng() > skipChance) {
        if (!penDown) {
          ctx.moveTo(bx, by);
          penDown = true;
        } else {
          ctx.lineTo(bx, by);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
  }

  // 4. 寥落泼墨飞溅（圆润微椭墨滴，非方形像素点）
  for (let d = 0; d < 14; d++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.min(w, h) * (0.24 + rng() * 0.28);
    const dx = cx + Math.cos(a) * dist * 1.2;
    const dy = cy + Math.sin(a) * dist * 0.85;
    const dr = 0.9 + rng() * 2.4;
    ctx.fillStyle = `rgba(${pigment.edge}, ${((0.25 + rng() * 0.4) * intensity).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dx, dy, dr, dr * (0.6 + rng() * 0.6), a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface CinnabarSealOptions {
  text?: string;
  seed?: SeedInput;
  style?: 'zhuwen' | 'baiwen';
  distress?: number;
}

/**
 * 程序化朱砂篆印（带印泥颗粒、斑驳缺口与金石质感）
 */
export function renderCinnabarSeal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: CinnabarSealOptions = {},
): void {
  const { text = '繁生千相', seed = 'seal-main', style = 'baiwen', distress = 0.42 } = options;
  const rng = mulberry32(`${seed}-${text}-${style}`);
  const pad = Math.max(3, Math.min(w, h) * 0.08);
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rng() - 0.5) * 0.04);
  ctx.translate(-w / 2, -h / 2);

  if (style === 'baiwen') {
    const grad = ctx.createRadialGradient(w * 0.45, h * 0.42, iw * 0.08, w * 0.5, h * 0.5, iw * 0.72);
    grad.addColorStop(0, '#B44331');
    grad.addColorStop(0.75, '#A63B2A');
    grad.addColorStop(1, '#7A2619');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, iw, ih);

    ctx.strokeStyle = 'rgba(230, 223, 211, 0.85)';
    ctx.lineWidth = Math.max(1.2, iw * 0.032);
    const inner = Math.max(3, iw * 0.085);
    ctx.strokeRect(pad + inner, pad + inner, iw - inner * 2, ih - inner * 2);
  } else {
    ctx.strokeStyle = '#A63B2A';
    ctx.lineWidth = Math.max(2, iw * 0.06);
    ctx.strokeRect(pad, pad, iw, ih);
  }

  const chars = Array.from(text).slice(0, 4);
  ctx.fillStyle = style === 'baiwen' ? '#E6DFD3' : '#A63B2A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const innerBox = iw * 0.72;
  if (chars.length === 1) {
    ctx.font = `700 ${Math.round(innerBox * 0.82)}px "Noto Serif SC", "Songti SC", serif`;
    ctx.fillText(chars[0]!, w / 2, h / 2 + 1);
  } else if (chars.length === 2) {
    ctx.font = `700 ${Math.round(innerBox * 0.46)}px "Noto Serif SC", "Songti SC", serif`;
    ctx.fillText(chars[0]!, w / 2, h * 0.34);
    ctx.fillText(chars[1]!, w / 2, h * 0.67);
  } else {
    const fs = Math.round(innerBox * 0.42);
    ctx.font = `700 ${fs}px "Noto Serif SC", "Songti SC", serif`;
    const positions: [number, number][] = [
      [w * 0.64, h * 0.34],
      [w * 0.64, h * 0.66],
      [w * 0.36, h * 0.34],
      [w * 0.36, h * 0.66],
    ];
    chars.forEach((ch, idx) => {
      const pos = positions[idx];
      if (pos) ctx.fillText(ch, pos[0], pos[1]);
    });
  }

  ctx.globalCompositeOperation = 'destination-out';
  const specks = Math.round(iw * ih * 0.045 * distress);
  for (let i = 0; i < specks; i++) {
    const sx = pad + rng() * iw;
    const sy = pad + rng() * ih;
    const sr = 0.6 + rng() * 1.4;
    ctx.fillStyle = `rgba(0,0,0,${0.25 + rng() * 0.55})`;
    ctx.fillRect(sx, sy, sr, sr);
  }

  const chips = Math.round(10 * distress);
  for (let i = 0; i < chips; i++) {
    const side = Math.floor(rng() * 4);
    let ex = pad;
    let ey = pad;
    if (side === 0) {
      ex = pad + rng() * iw;
      ey = pad;
    } else if (side === 1) {
      ex = pad + iw;
      ey = pad + rng() * ih;
    } else if (side === 2) {
      ex = pad + rng() * iw;
      ey = pad + ih;
    } else {
      ex = pad;
      ey = pad + rng() * ih;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(ex - 1.5, ey - 1.5, 2 + rng() * 2.5, 2 + rng() * 2.5);
  }

  ctx.restore();
}
