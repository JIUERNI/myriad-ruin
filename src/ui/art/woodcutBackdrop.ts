import { mulberry32, type SeedInput } from './prng';
import { paintDarkWovenBackdrop } from './textures';

export interface WoodcutBackdropOptions {
  seed?: SeedInput;
  variant?: 'archway' | 'alley';
  showVermilionSeal?: boolean;
}

/** Draw a hand-carved woodcut line with subtle chisel wobble. */
function drawCarvedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
  jitter = 0.7,
): void {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const segs = Math.max(2, Math.min(18, Math.round(dist / 26)));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const mx = x1 + (x2 - x1) * t + (rng() - 0.5) * jitter;
    const my = y1 + (y2 - y1) * t + (rng() - 0.5) * jitter;
    ctx.lineTo(mx, my);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Fill a closed polygon with woodblock parallel hatching (and optional cross-hatching). */
function hatchPolygon(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  options: {
    angleDeg: number;
    spacing: number;
    strokeStyle: string;
    lineWidth?: number;
    crossAngleDeg?: number;
    crossAlpha?: number;
    rng: () => number;
    jitter?: number;
  },
): void {
  if (points.length < 3) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i]![0], points[i]![1]);
  }
  ctx.closePath();
  ctx.clip();

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const diag = Math.hypot(maxX - minX, maxY - minY) * 0.65;

  const drawPass = (angleDeg: number, spacing: number, strokeStyle: string, lw: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lw;
    for (let y = -diag; y <= diag; y += spacing) {
      const wobble = (options.rng() - 0.5) * (options.jitter ?? 1.1);
      // Slight broken-chisel dash gaps on long strokes
      const xStart = -diag + options.rng() * 6;
      const xEnd = diag - options.rng() * 6;
      ctx.beginPath();
      ctx.moveTo(xStart, y + wobble);
      ctx.lineTo(xEnd, y - wobble * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawPass(options.angleDeg, options.spacing, options.strokeStyle, options.lineWidth ?? 0.85);
  if (options.crossAngleDeg !== undefined) {
    drawPass(
      options.crossAngleDeg,
      options.spacing * 1.45,
      options.strokeStyle,
      (options.lineWidth ?? 0.85) * 0.72,
    );
  }
  ctx.restore();
}

/** Paint rhythmic horizontal woodblock sky gouges + crescent/veiled cold moon + drifting mist bands. */
function drawWoodcutSkyAndMoon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
  moonXRatio = 0.27,
  moonYRatio = 0.21,
): void {
  const mx = w * moonXRatio;
  const my = h * moonYRatio;
  const moonR = Math.min(w, h) * 0.056;

  // 1. 木刻长条云天刀痕（水平微弧断续刻线，打破左上大块空白）
  ctx.save();
  for (let band = 0; band < 44; band++) {
    const y = h * (0.03 + (band / 44) * 0.52);
    const segs = 3 + Math.floor(rng() * 4);
    for (let s = 0; s < segs; s++) {
      const x1 = rng() * w * 0.85;
      const len = w * (0.06 + rng() * 0.16);
      const distMoon = Math.hypot(x1 + len * 0.5 - mx, y - my);
      const nearMoonBoost = Math.max(0, 1 - distMoon / (w * 0.36));
      const alpha = 0.028 + nearMoonBoost * 0.095 + rng() * 0.02;
      ctx.strokeStyle = `rgba(217, 210, 197, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.75 + nearMoonBoost * 0.7;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.quadraticCurveTo(x1 + len * 0.5, y + (rng() - 0.5) * 4.5, x1 + len, y + (rng() - 0.5) * 2.5);
      ctx.stroke();
    }
  }

  // 2. 冷月光晕（同心木刻断线光环 + 柔和寒光）
  const glow = ctx.createRadialGradient(mx, my, moonR * 0.6, mx, my, moonR * 5.8);
  glow.addColorStop(0, 'rgba(230, 223, 211, 0.26)');
  glow.addColorStop(0.35, 'rgba(217, 210, 197, 0.09)');
  glow.addColorStop(1, 'rgba(16, 16, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - moonR * 6, my - moonR * 6, moonR * 12, moonR * 12);

  // 同心木刻断弧晕环
  for (let rIdx = 1; rIdx <= 5; rIdx++) {
    const r = moonR * (1.28 + rIdx * 0.44);
    const arcs = 5 + rIdx * 2;
    ctx.strokeStyle = `rgba(217, 210, 197, ${(0.22 / rIdx).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    for (let a = 0; a < arcs; a++) {
      const start = (a / arcs) * Math.PI * 2 + rng() * 0.3;
      const span = (Math.PI * 1.15) / arcs;
      ctx.beginPath();
      ctx.arc(mx, my, r + (rng() - 0.5) * 2, start, start + span);
      ctx.stroke();
    }
  }

  // 月轮本体（浅绢实面 + 微弱云翳木刻横条）
  ctx.fillStyle = '#DDD5C7';
  ctx.beginPath();
  ctx.arc(mx, my, moonR, 0, Math.PI * 2);
  ctx.fill();

  // 月面暗刻斑与飘过月前的细雾带
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, moonR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(18, 18, 20, 0.24)';
  ctx.beginPath();
  ctx.arc(mx - moonR * 0.26, my - moonR * 0.14, moonR * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 16, 18, 0.82)';
  ctx.fillRect(mx - moonR * 1.2, my + moonR * 0.22, moonR * 2.4, moonR * 0.15);
  ctx.fillRect(mx - moonR * 1.2, my + moonR * 0.52, moonR * 2.4, moonR * 0.09);
  ctx.restore();

  // 3. 左上探入的暗松古枝（建立前景留白与视觉引导）
  ctx.strokeStyle = '#09090b';
  ctx.fillStyle = '#09090b';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-10, h * 0.07);
  ctx.bezierCurveTo(w * 0.08, h * 0.09, w * 0.14, h * 0.15, w * 0.21, h * 0.13);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.07, h * 0.1);
  ctx.quadraticCurveTo(w * 0.12, h * 0.05, w * 0.18, h * 0.06);
  ctx.stroke();

  // 松针木刻簇（暗底 + 极细受月背光银边）
  const needleClusters: [number, number, number][] = [
    [w * 0.05, h * 0.06, 26],
    [w * 0.11, h * 0.08, 32],
    [w * 0.16, h * 0.055, 24],
    [w * 0.15, h * 0.13, 30],
    [w * 0.2, h * 0.12, 22],
  ];
  for (const [cx, cy, rad] of needleClusters) {
    for (let i = 0; i < 19; i++) {
      const a = -Math.PI * 0.9 + (i / 18) * Math.PI * 1.4 + (rng() - 0.5) * 0.12;
      const len = rad * (0.65 + rng() * 0.5);
      ctx.strokeStyle = i % 5 === 0 ? 'rgba(217, 210, 197, 0.34)' : '#09090b';
      ctx.lineWidth = i % 5 === 0 ? 0.9 : 1.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Paint 3 layered mountain silhouettes with woodcut shaded-slope hatching and mist bands. */
function drawLayeredMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
): void {
  const ridges: { pts: [number, number][]; fill: string; hatch: string; mistY: number; mistA: number }[] = [
    {
      // 远山层（最淡）
      pts: [
        [0, h * 0.58],
        [w * 0.12, h * 0.45],
        [w * 0.25, h * 0.5],
        [w * 0.39, h * 0.38],
        [w * 0.53, h * 0.46],
        [w * 0.68, h * 0.34],
        [w * 0.85, h * 0.4],
        [w, h * 0.28],
        [w, h * 0.72],
        [0, h * 0.72],
      ],
      fill: '#131316',
      hatch: 'rgba(217, 210, 197, 0.16)',
      mistY: h * 0.49,
      mistA: 0.11,
    },
    {
      // 中山层
      pts: [
        [0, h * 0.65],
        [w * 0.18, h * 0.54],
        [w * 0.34, h * 0.57],
        [w * 0.5, h * 0.44],
        [w * 0.64, h * 0.51],
        [w * 0.81, h * 0.39],
        [w, h * 0.44],
        [w, h * 0.8],
        [0, h * 0.8],
      ],
      fill: '#101013',
      hatch: 'rgba(217, 210, 197, 0.24)',
      mistY: h * 0.56,
      mistA: 0.14,
    },
  ];

  for (const ridge of ridges) {
    ctx.save();
    ctx.fillStyle = ridge.fill;
    ctx.beginPath();
    ctx.moveTo(ridge.pts[0]![0], ridge.pts[0]![1]);
    for (let i = 1; i < ridge.pts.length; i++) {
      ctx.lineTo(ridge.pts[i]![0], ridge.pts[i]![1]);
    }
    ctx.closePath();
    ctx.fill();

    // 阴坡木刻排线（斜向 48°）
    hatchPolygon(ctx, ridge.pts, {
      angleDeg: 48,
      spacing: 7,
      strokeStyle: ridge.hatch,
      lineWidth: 0.8,
      rng,
      jitter: 1.4,
    });

    // 受月阳脊明线
    ctx.strokeStyle = ridge.hatch;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < ridge.pts.length - 3; i++) {
      const [x1, y1] = ridge.pts[i]!;
      const [x2, y2] = ridge.pts[i + 1]!;
      drawCarvedLine(ctx, x1, y1, x2, y2, rng, 1.2);
    }

    // 山腰空气透视横雾带
    const mist = ctx.createLinearGradient(0, ridge.mistY - 36, 0, ridge.mistY + 46);
    mist.addColorStop(0, 'rgba(217, 210, 197, 0)');
    mist.addColorStop(0.5, `rgba(217, 210, 197, ${ridge.mistA})`);
    mist.addColorStop(1, 'rgba(16, 16, 18, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, ridge.mistY - 36, w, 82);
    ctx.restore();
  }
}

/** Draw a woodcut-carved tiled house with lit roof ribs, cross-hatched shadow walls & chisel grain. */
function drawWoodcutHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  strokeCol: string,
  brightness: number,
  rng: () => number,
): void {
  ctx.save();

  const roofPts: [number, number][] = [
    [x, y],
    [x + width * 0.65, y - height * 0.55],
    [x + width, y - height * 0.25],
    [x + width * 0.38, y + height * 0.35],
  ];

  const frontWallPts: [number, number][] = [
    [x + width * 0.38, y + height * 0.35],
    [x + width * 0.96, y - height * 0.2],
    [x + width * 0.96, y + height * 0.72],
    [x + width * 0.38, y + height * 1.25],
  ];

  const gableWallPts: [number, number][] = [
    [x + width * 0.04, y + height * 0.04],
    [x + width * 0.38, y + height * 0.35],
    [x + width * 0.38, y + height * 1.25],
    [x + width * 0.04, y + height * 0.88],
  ];

  // 1. 左侧背光山墙（深墨块 + 交叉排线）
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  gableWallPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();
  hatchPolygon(ctx, gableWallPts, {
    angleDeg: -22,
    crossAngleDeg: 68,
    spacing: 5.5,
    strokeStyle: `rgba(217, 210, 197, ${(0.14 * brightness).toFixed(3)})`,
    lineWidth: 0.7,
    rng,
  });

  // 2. 右侧阴面檐墙（深灰块 + 垂直木板排线）
  ctx.fillStyle = '#0d0d10';
  ctx.beginPath();
  frontWallPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();
  hatchPolygon(ctx, frontWallPts, {
    angleDeg: 88,
    spacing: 6.5,
    strokeStyle: `rgba(217, 210, 197, ${(0.2 * brightness).toFixed(3)})`,
    lineWidth: 0.75,
    rng,
  });

  // 檐下压暗投影带
  ctx.fillStyle = 'rgba(6, 6, 8, 0.88)';
  ctx.beginPath();
  ctx.moveTo(x + width * 0.38, y + height * 0.35);
  ctx.lineTo(x + width * 0.96, y - height * 0.2);
  ctx.lineTo(x + width * 0.96, y - height * 0.04);
  ctx.lineTo(x + width * 0.38, y + height * 0.52);
  ctx.closePath();
  ctx.fill();

  // 门窗黑洞与格栅
  const wx = x + width * 0.54;
  const wy = y + height * 0.44;
  const ww = width * 0.14;
  const wh = height * 0.34;
  ctx.fillStyle = '#050506';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.5, wy);
  ctx.lineTo(wx + ww * 0.5, wy + wh);
  ctx.moveTo(wx, wy + wh * 0.5);
  ctx.lineTo(wx + ww, wy + wh * 0.5);
  ctx.stroke();

  // 3. 屋顶主体（阳坡明块 + 密集刀刻排瓦 + 亮屋脊）
  ctx.fillStyle = '#121215';
  ctx.beginPath();
  roofPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();

  // 屋面受光块面排线
  const ribs = Math.max(7, Math.floor(width / 10));
  for (let i = 1; i < ribs; i++) {
    const t = i / ribs;
    const rx1 = x + width * 0.65 * t;
    const ry1 = y - height * 0.55 * t;
    const rx2 = x + width * 0.38 + (width - width * 0.38) * t;
    const ry2 = y + height * 0.35 + (-height * 0.25 - height * 0.35) * t;
    ctx.strokeStyle = `rgba(217, 210, 197, ${((0.28 + (i % 2) * 0.18) * brightness).toFixed(3)})`;
    ctx.lineWidth = i % 2 === 0 ? 1.15 : 0.7;
    drawCarvedLine(ctx, rx1, ry1, rx2, ry2, rng, 0.8);
  }

  // 屋脊受月白刀明线（粗实高光）
  ctx.strokeStyle = `rgba(230, 223, 211, ${(0.82 * brightness).toFixed(3)})`;
  ctx.lineWidth = 1.9;
  drawCarvedLine(ctx, x, y, x + width * 0.65, y - height * 0.55, rng, 0.7);

  // 屋檐轮廓刀刻边
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.25;
  drawCarvedLine(ctx, x + width * 0.65, y - height * 0.55, x + width, y - height * 0.25, rng, 0.7);
  drawCarvedLine(ctx, x + width, y - height * 0.25, x + width * 0.38, y + height * 0.35, rng, 0.7);
  drawCarvedLine(ctx, x, y, x + width * 0.38, y + height * 0.35, rng, 0.7);

  ctx.restore();
}

/**
 * 木刻版画主景渲染器（含排线/交叉排线明暗块面、三层远山雾带、冷月古松、刀痕抖动与前景压暗）
 */
export function renderWoodcutBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: WoodcutBackdropOptions = {},
): void {
  const { seed = 2026, variant = 'archway', showVermilionSeal = true } = options;
  const rng = mulberry32(seed);
  paintDarkWovenBackdrop(ctx, w, h, {
    seed,
    beamOriginX: 0.29,
    beamOriginY: 0.16,
    beamIntensity: 0.22,
  });

  const sx = w / 1280;
  const sy = h / 720;

  if (variant === 'alley') {
    drawWoodcutSkyAndMoon(ctx, w, h, rng, 0.34, 0.18);
    drawLayeredMountains(ctx, w, h, rng);

    // 夜间坊巷木刻：两侧高墙交叉排线 + 湿润石板路反射月光刀痕 + 孤悬朱灯
    const leftWall: [number, number][] = [
      [0, h * 0.26],
      [w * 0.44, h * 0.47],
      [w * 0.44, h * 0.78],
      [0, h],
    ];
    const rightWall: [number, number][] = [
      [w, h * 0.2],
      [w * 0.64, h * 0.47],
      [w * 0.64, h * 0.78],
      [w, h],
    ];
    for (const wall of [leftWall, rightWall]) {
      ctx.fillStyle = '#0c0c0e';
      ctx.beginPath();
      wall.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      hatchPolygon(ctx, wall, {
        angleDeg: 85,
        crossAngleDeg: 18,
        spacing: 7,
        strokeStyle: 'rgba(217, 210, 197, 0.22)',
        lineWidth: 0.85,
        rng,
      });
    }

    // 透视湿润石板路
    const vx = w * 0.54;
    const vy = h * 0.48;
    for (let r = 1; r <= 12; r++) {
      const t = Math.pow(r / 12, 1.85);
      const y = vy + (h - vy) * t;
      const spread = w * (0.08 + t * 0.44);
      ctx.strokeStyle = `rgba(217, 210, 197, ${(0.14 + t * 0.26).toFixed(3)})`;
      ctx.lineWidth = 0.8 + t * 0.8;
      drawCarvedLine(ctx, vx - spread, y, vx + spread, y, rng, 1.1);
    }

    drawWoodcutHouse(ctx, w * 0.02, h * 0.56, 260 * sx, 130 * sy, 'rgba(217,210,197,0.48)', 0.78, rng);
    drawWoodcutHouse(ctx, w * 0.66, h * 0.52, 320 * sx, 150 * sy, 'rgba(217,210,197,0.58)', 0.92, rng);

    if (showVermilionSeal) {
      const lx = w * 0.64;
      const ly = h * 0.44;
      const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 74 * sx);
      glow.addColorStop(0, 'rgba(166, 59, 42, 0.5)');
      glow.addColorStop(0.55, 'rgba(166, 59, 42, 0.14)');
      glow.addColorStop(1, 'rgba(166, 59, 42, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 80 * sx, ly - 80 * sy, 160 * sx, 160 * sy);

      ctx.strokeStyle = 'rgba(217, 210, 197, 0.65)';
      ctx.lineWidth = 1.2;
      drawCarvedLine(ctx, lx, ly - 38 * sy, lx, ly - 12 * sy, rng, 0.4);
      ctx.fillStyle = '#A63B2A';
      ctx.fillRect(lx - 8 * sx, ly - 12 * sy, 16 * sx, 26 * sy);
      ctx.strokeStyle = 'rgba(230, 223, 211, 0.75)';
      ctx.strokeRect(lx - 8 * sx, ly - 12 * sy, 16 * sx, 26 * sy);
    }
    return;
  }

  // ==================== ARCHWAY WOODCUT MASTER SCENE ====================
  // 1. 天空木刻长刀纹 + 冷月光环 + 左上古松枝
  drawWoodcutSkyAndMoon(ctx, w, h, rng, 0.27, 0.2);

  // 2. 多层远山与空气透视雾带
  drawLayeredMountains(ctx, w, h, rng);

  // 3. 中景残垣城垛（实体暗块 + 砖石交叉排线 + 受月垛口白边）
  const wallPts: [number, number][] = [
    [w * 0.34, h * 0.47],
    [w * 0.4, h * 0.47],
    [w * 0.41, h * 0.55],
    [w * 0.43, h * 0.55],
    [w * 0.43, h * 0.46],
    [w * 0.47, h * 0.46],
    [w * 0.47, h * 0.48],
    [w * 0.49, h * 0.48],
    [w * 0.49, h * 0.46],
    [w * 0.53, h * 0.46],
    [w * 0.54, h * 0.5],
    [w * 0.6, h * 0.49],
    [w * 0.62, h * 0.45],
    [w * 0.92, h * 0.45],
    [w * 0.96, h * 0.52],
    [w, h * 0.52],
    [w, h],
    [w * 0.34, h],
  ];
  ctx.fillStyle = '#0e0e11';
  ctx.beginPath();
  wallPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();

  hatchPolygon(ctx, wallPts, {
    angleDeg: 2,
    crossAngleDeg: 89,
    spacing: 9,
    strokeStyle: 'rgba(217, 210, 197, 0.16)',
    lineWidth: 0.75,
    rng,
  });

  // 城墙顶沿受月亮线
  ctx.strokeStyle = 'rgba(230, 223, 211, 0.58)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < wallPts.length - 3; i++) {
    drawCarvedLine(ctx, wallPts[i]![0], wallPts[i]![1], wallPts[i + 1]![0], wallPts[i + 1]![1], rng, 0.7);
  }

  // 城门深黑拱洞 + 券石排线
  ctx.save();
  ctx.fillStyle = '#050506';
  ctx.beginPath();
  ctx.moveTo(w * 0.78, h * 0.66);
  ctx.lineTo(w * 0.78, h * 0.56);
  ctx.arc(w * 0.805, h * 0.56, w * 0.025, Math.PI, 0);
  ctx.lineTo(w * 0.83, h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();

  // 4. 核心地标：三间四柱古典牌楼（实块暗影 + 斗拱细刻 + 瓦陇刀纹 + 唯一朱印）
  const ax = w * 0.805;
  const ay = h * 0.24;
  ctx.save();

  // 牌楼后方淡淡云雾反衬，拉出建筑轮廓剪影
  const archGlow = ctx.createRadialGradient(ax, ay + 40 * sy, 20, ax, ay + 40 * sy, 230 * sx);
  archGlow.addColorStop(0, 'rgba(217, 210, 197, 0.16)');
  archGlow.addColorStop(1, 'rgba(16, 16, 18, 0)');
  ctx.fillStyle = archGlow;
  ctx.fillRect(ax - 240 * sx, ay - 80 * sy, 480 * sx, 300 * sy);

  // 四根立柱（受光左白边 + 右暗排线）
  [-115, -62, 62, 115].forEach((dx) => {
    const px = ax + (dx - 5.5) * sx;
    const py = ay + 44 * sy;
    const pw = 11 * sx;
    const ph = 152 * sy;
    ctx.fillStyle = '#0b0b0d';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(230, 223, 211, 0.78)';
    ctx.lineWidth = 1.3;
    drawCarvedLine(ctx, px, py, px, py + ph, rng, 0.5);
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.35)';
    ctx.lineWidth = 0.9;
    drawCarvedLine(ctx, px + pw, py, px + pw, py + ph, rng, 0.5);
  });

  // 横枋、斗拱与匾额
  ctx.fillStyle = '#0c0c0e';
  ctx.fillRect(ax - 115 * sx, ay + 44 * sy, 230 * sx, 36 * sy);
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.68)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ax - 62 * sx, ay + 46 * sy, 124 * sx, 34 * sy);
  ctx.strokeRect(ax - 34 * sx, ay + 53 * sy, 68 * sx, 22 * sy);
  // 斗拱细竖刻
  for (let i = -54; i <= 54; i += 12) {
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.42)';
    ctx.beginPath();
    ctx.moveTo(ax + i * sx, ay + 42 * sy);
    ctx.lineTo(ax + i * sx, ay + 48 * sy);
    ctx.stroke();
  }

  // 主屋顶（深墨实底 + 刀刻瓦陇 + 翘角亮脊）
  ctx.fillStyle = '#0f0f12';
  ctx.beginPath();
  ctx.moveTo(ax - 128 * sx, ay + 12 * sy);
  ctx.quadraticCurveTo(ax - 75 * sx, ay + 14 * sy, ax - 54 * sx, ay - 26 * sy);
  ctx.lineTo(ax + 54 * sx, ay - 26 * sy);
  ctx.quadraticCurveTo(ax + 75 * sx, ay + 14 * sy, ax + 128 * sx, ay + 12 * sy);
  ctx.quadraticCurveTo(ax + 86 * sx, ay + 36 * sy, ax + 68 * sx, ay + 42 * sy);
  ctx.lineTo(ax - 68 * sx, ay + 42 * sy);
  ctx.quadraticCurveTo(ax - 86 * sx, ay + 36 * sy, ax - 128 * sx, ay + 12 * sy);
  ctx.closePath();
  ctx.fill();

  // 密集瓦陇木刻明暗交替线
  for (let i = -54; i <= 54; i += 7) {
    ctx.strokeStyle = i % 14 === 0 ? 'rgba(230, 223, 211, 0.62)' : 'rgba(217, 210, 197, 0.28)';
    ctx.lineWidth = i % 14 === 0 ? 1.1 : 0.7;
    drawCarvedLine(ctx, ax + i * 0.85 * sx, ay - 24 * sy, ax + i * 1.48 * sx, ay + 24 * sy, rng, 0.5);
  }
  ctx.strokeStyle = 'rgba(230, 223, 211, 0.86)';
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // 左右次间小飞檐
  [-1, 1].forEach((dir) => {
    ctx.fillStyle = '#0e0e11';
    ctx.beginPath();
    ctx.moveTo(ax + dir * 62 * sx, ay + 44 * sy);
    ctx.lineTo(ax + dir * 136 * sx, ay + 44 * sy);
    ctx.quadraticCurveTo(ax + dir * 158 * sx, ay + 56 * sy, ax + dir * 184 * sx, ay + 48 * sy);
    ctx.quadraticCurveTo(ax + dir * 148 * sx, ay + 74 * sy, ax + dir * 124 * sx, ay + 76 * sy);
    ctx.lineTo(ax + dir * 62 * sx, ay + 76 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.68)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // 全画幅唯一朱印（微弱印晕 + 精致双框）
  if (showVermilionSeal) {
    const sGlow = ctx.createRadialGradient(ax, ay + 92 * sy, 2, ax, ay + 92 * sy, 36 * sx);
    sGlow.addColorStop(0, 'rgba(166, 59, 42, 0.36)');
    sGlow.addColorStop(1, 'rgba(166, 59, 42, 0)');
    ctx.fillStyle = sGlow;
    ctx.fillRect(ax - 40 * sx, ay + 54 * sy, 80 * sx, 80 * sy);

    ctx.fillStyle = '#A63B2A';
    ctx.fillRect(ax - 9.5 * sx, ay + 83 * sy, 19 * sx, 19 * sy);
    ctx.strokeStyle = 'rgba(230, 223, 211, 0.72)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(ax - 6.5 * sx, ay + 86 * sy, 13 * sx, 13 * sy);
  }
  ctx.restore();

  // 5. 前景层叠木刻瓦房群（由远及近明暗递增）
  const houses: [number, number, number, number, string, number][] = [
    [0.44, 0.62, 165, 84, 'rgba(217,210,197,0.38)', 0.56],
    [0.54, 0.59, 145, 76, 'rgba(217,210,197,0.40)', 0.6],
    [0.64, 0.6, 170, 88, 'rgba(217,210,197,0.44)', 0.65],
    [0.78, 0.64, 180, 92, 'rgba(217,210,197,0.46)', 0.68],
    [0.46, 0.72, 240, 118, 'rgba(217,210,197,0.56)', 0.78],
    [0.65, 0.71, 210, 108, 'rgba(217,210,197,0.54)', 0.78],
    [0.86, 0.68, 220, 112, 'rgba(217,210,197,0.58)', 0.82],
    [0.36, 0.83, 220, 115, 'rgba(217,210,197,0.62)', 0.9],
    [0.6, 0.86, 265, 132, 'rgba(217,210,197,0.70)', 1.0],
  ];
  houses.forEach(([fx, fy, fw, fh, col, bright]) => {
    drawWoodcutHouse(ctx, w * fx, h * fy, fw * sx, fh * sy, col, bright, rng);
  });

  // 6. 右下硬朗山石 + 底部前景压暗晕（确立纵深与稳重基座）
  const rockPts: [number, number][] = [
    [w * 0.85, h],
    [w * 0.9, h * 0.81],
    [w * 0.96, h * 0.77],
    [w, h * 0.71],
    [w, h],
  ];
  ctx.fillStyle = '#070709';
  ctx.beginPath();
  rockPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.fill();
  hatchPolygon(ctx, rockPts, {
    angleDeg: -36,
    crossAngleDeg: 52,
    spacing: 6,
    strokeStyle: 'rgba(217, 210, 197, 0.24)',
    lineWidth: 0.85,
    rng,
  });
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.56)';
  ctx.lineWidth = 1.3;
  drawCarvedLine(ctx, w * 0.85, h, w * 0.9, h * 0.81, rng, 1.0);
  drawCarvedLine(ctx, w * 0.9, h * 0.81, w * 0.96, h * 0.77, rng, 1.0);
  drawCarvedLine(ctx, w * 0.96, h * 0.77, w, h * 0.71, rng, 1.0);

  // 底部与四角微压暗暗角（聚焦中景牌楼与左侧菜单）
  const vignette = ctx.createLinearGradient(0, h * 0.76, 0, h);
  vignette.addColorStop(0, 'rgba(8, 8, 10, 0)');
  vignette.addColorStop(1, 'rgba(6, 6, 8, 0.68)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, h * 0.76, w, h * 0.24);
}
