import { mulberry32, type SeedInput } from './prng';
import { paintDarkWovenBackdrop } from './textures';

export interface StippleMapNode {
  id: string;
  label: string;
  /** Normalized coordinates [0..1] */
  x: number;
  y: number;
  kind?: 'city' | 'faction';
  current?: boolean;
  locked?: boolean;
}

export interface StippleMapOptions {
  seed?: SeedInput;
  nodes?: StippleMapNode[];
  edges?: [number, number][];
  showGrid?: boolean;
  showCompass?: boolean;
  showLabels?: boolean;
}

export const DEFAULT_STIPPLE_NODES: StippleMapNode[] = [
  { id: 'yiti', label: '义体坊', x: 0.16, y: 0.22, kind: 'faction' },
  { id: 'jiulv', label: '旧律司', x: 0.84, y: 0.22, kind: 'faction' },
  { id: 'sanctum', label: '数据圣所', x: 0.16, y: 0.78, kind: 'faction', locked: true },
  { id: 'nantianmen', label: '南天门', x: 0.84, y: 0.78, kind: 'faction' },
  { id: 'kiln', label: '废瓷窑', x: 0.42, y: 0.34, kind: 'city' },
  { id: 'post', label: '槐树驿', x: 0.52, y: 0.51, kind: 'city', current: true },
  { id: 'granary', label: '旧官仓', x: 0.65, y: 0.36, kind: 'city' },
  { id: 'bridge', label: '青石桥', x: 0.62, y: 0.68, kind: 'city' },
  { id: 'ferry', label: '野渡口', x: 0.38, y: 0.68, kind: 'city' },
];

export const DEFAULT_STIPPLE_EDGES: [number, number][] = [
  [0, 4],
  [1, 6],
  [2, 8],
  [3, 7],
  [4, 5],
  [5, 6],
  [5, 7],
  [5, 8],
  [4, 6],
  [7, 8],
];

/**
 * 点刻地图底图（供 MapWorld 使用）：暗绢底 + 赭石经纬格 + 点刻山脉与河道 + 节点连线与地标
 */
export function renderStippleMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options: StippleMapOptions = {},
): void {
  const {
    seed = 8848,
    nodes = DEFAULT_STIPPLE_NODES,
    edges = DEFAULT_STIPPLE_EDGES,
    showGrid = true,
    showCompass = true,
    showLabels = true,
  } = options;
  const rng = mulberry32(seed);

  paintDarkWovenBackdrop(ctx, w, h, { seed, beamOriginX: 0.5, beamOriginY: 0.14, beamIntensity: 0.22 });

  // 1. 赭石古舆图网格与外双线图框
  if (showGrid) {
    ctx.strokeStyle = 'rgba(140, 90, 60, 0.18)';
    ctx.lineWidth = 1;
    const step = Math.max(48, Math.round(w / 14));
    for (let x = step; x < w - 20; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, h - 20);
      ctx.stroke();
    }
    for (let y = step; y < h - 20; y += step) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(w - 20, y);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(217, 210, 197, 0.32)';
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.14)';
  ctx.strokeRect(19, 19, w - 38, h - 38);

  // 2. 暗河双线水脉（贯穿中城）
  ctx.save();
  ctx.strokeStyle = 'rgba(74, 107, 114, 0.42)';
  ctx.lineWidth = 1.3;
  for (const offset of [-3.5, 3.5]) {
    ctx.beginPath();
    ctx.moveTo(22, h * 0.62 + offset);
    ctx.bezierCurveTo(
      w * 0.28,
      h * 0.52 + offset,
      w * 0.56,
      h * 0.72 + offset,
      w - 22,
      h * 0.46 + offset,
    );
    ctx.stroke();
  }
  ctx.restore();

  // 3. 点刻山脉（铜版画点阵阴面）
  const mountainCount = 8;
  for (let m = 0; m < mountainCount; m++) {
    const cx = w * (0.14 + rng() * 0.72);
    const cy = h * (0.16 + rng() * 0.68);
    const rx = w * (0.07 + rng() * 0.05);
    const ry = h * (0.05 + rng() * 0.04);
    ctx.fillStyle = m % 2 === 0 ? 'rgba(217,210,197,0.38)' : 'rgba(140,90,60,0.48)';
    for (let i = 0; i < 360; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.pow(rng(), 0.72);
      ctx.fillRect(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r, 1.25, 1.25);
    }
    // 山脊细线
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.65, cy + ry * 0.35);
    ctx.lineTo(cx - rx * 0.1, cy - ry * 0.52);
    ctx.lineTo(cx + rx * 0.62, cy + ry * 0.3);
    ctx.stroke();
  }

  // 4. 道路虚线连线
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 90, 60, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 5]);
  edges.forEach(([ai, bi]) => {
    const a = nodes[ai];
    const b = nodes[bi];
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(w * a.x, h * a.y);
    ctx.lineTo(w * b.x, h * b.y);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();

  // 5. 节点标记（城内方形 / 势力双框菱印 / 当前节点朱红 / 未解锁灰雾）
  nodes.forEach((node) => {
    const px = w * node.x;
    const py = h * node.y;
    ctx.save();
    if (node.kind === 'faction') {
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = node.current ? '#A63B2A' : node.locked ? 'rgba(95,92,88,0.45)' : '#141416';
      ctx.strokeStyle = node.current
        ? '#A63B2A'
        : node.locked
          ? 'rgba(217,210,197,0.3)'
          : 'rgba(217,210,197,0.75)';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    } else {
      ctx.fillStyle = node.current ? '#A63B2A' : '#121213';
      ctx.strokeStyle = node.current ? '#A63B2A' : '#D9D2C5';
      ctx.lineWidth = 1.2;
      ctx.fillRect(px - 5.5, py - 5.5, 11, 11);
      ctx.strokeRect(px - 5.5, py - 5.5, 11, 11);
      ctx.restore();
    }

    if (showLabels) {
      ctx.fillStyle = node.locked ? 'rgba(217,210,197,0.4)' : '#D9D2C5';
      ctx.font = `${node.kind === 'faction' ? '700 14px' : '13px'} "Noto Serif SC", "Songti SC", serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(node.locked ? `${node.label}（未明）` : node.label, px + 14, py + 1);
    }
  });

  // 6. 右上角古舆图方位罗盘
  if (showCompass) {
    const rx = w - 58;
    const ry = 56;
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 210, 197, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rx, ry, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx, ry - 24);
    ctx.lineTo(rx, ry + 24);
    ctx.moveTo(rx - 24, ry);
    ctx.lineTo(rx + 24, ry);
    ctx.stroke();
    // 北向朱红指针尖
    ctx.fillStyle = '#A63B2A';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 18);
    ctx.lineTo(rx - 3.5, ry - 5);
    ctx.lineTo(rx + 3.5, ry - 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(217, 210, 197, 0.72)';
    ctx.font = '10px "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('北', rx, ry - 28);
    ctx.restore();
  }
}
