import React, { useEffect, useRef } from 'react';

/**
 * 程序化主景：暗绢底 + 阴天冷光 + 城垛/牌楼/层叠瓦房线刻 + 唯一朱印。
 *
 * 来源：`fansheng_style.html` 的 renderHeroArchway / paintDarkWovenBackdrop / drawTiledHouse
 * （2026-11-28 从视觉规范样张原样搬过来，改成按容器尺寸重绘 + DPR 适配）。
 * 纯 Canvas 2D，无外部图片，符合 `file://` 离线约束。
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintDarkWovenBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, rng: () => number): void {
  ctx.fillStyle = '#101012';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const beam = ctx.createRadialGradient(w * 0.37, h * 0.08, 20, w * 0.42, h * 0.24, w * 0.42);
  beam.addColorStop(0, 'rgba(217, 210, 197, 0.32)');
  beam.addColorStop(0.45, 'rgba(217, 210, 197, 0.09)');
  beam.addColorStop(1, 'rgba(16, 16, 18, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.fillStyle = 'rgba(217, 210, 197, 0.03)';
  for (let i = 0; i < Math.floor((w * h) / 3600); i++) {
    ctx.fillRect(rng() * w, rng() * h, 1, 1);
  }
}

function drawTiledHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  strokeCol: string,
): void {
  ctx.save();
  ctx.fillStyle = '#0e0e10';
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.15;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width * 0.65, y - height * 0.55);
  ctx.lineTo(x + width, y - height * 0.25);
  ctx.lineTo(x + width * 0.38, y + height * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const ribs = Math.max(5, Math.floor(width / 13));
  ctx.lineWidth = 0.75;
  for (let i = 1; i < ribs; i++) {
    const t = i / ribs;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.65 * t, y - height * 0.55 * t);
    ctx.lineTo(
      x + width * 0.38 + (width - width * 0.38) * t,
      y + height * 0.35 + (-height * 0.25 - height * 0.35) * t,
    );
    ctx.stroke();
  }

  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(x + width * 0.38, y + height * 0.35);
  ctx.lineTo(x + width * 0.38, y + height * 1.15);
  ctx.lineTo(x + width * 0.96, y + height * 0.65);
  ctx.lineTo(x + width * 0.96, y - height * 0.2);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + width * 0.52, y + height * 0.42, width * 0.14, height * 0.36);
  ctx.restore();
}

function renderArchway(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rng = mulberry32(2026);
  paintDarkWovenBackdrop(ctx, w, h, rng);

  // 远山
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h * 0.5);
  ctx.lineTo(w * 0.58, h * 0.41);
  ctx.lineTo(w * 0.66, h * 0.44);
  ctx.lineTo(w * 0.92, h * 0.36);
  ctx.lineTo(w, h * 0.24);
  ctx.stroke();

  // 中景城垛
  ctx.fillStyle = '#111113';
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h * 0.47);
  const wallPts: Array<[number, number]> = [
    [0.4, 0.47], [0.41, 0.56], [0.43, 0.56], [0.43, 0.46],
    [0.47, 0.46], [0.47, 0.48], [0.49, 0.48], [0.49, 0.46],
    [0.53, 0.46], [0.54, 0.5], [0.6, 0.49], [0.62, 0.45],
    [0.92, 0.45], [0.96, 0.52], [1.0, 0.52], [1.0, 1.0], [0.34, 1.0],
  ];
  wallPts.forEach(([px, py]) => ctx.lineTo(w * px, h * py));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 小拱门
  ctx.beginPath();
  ctx.moveTo(w * 0.78, h * 0.64);
  ctx.lineTo(w * 0.78, h * 0.56);
  ctx.arc(w * 0.805, h * 0.56, w * 0.025, Math.PI, 0);
  ctx.lineTo(w * 0.83, h * 0.64);
  ctx.stroke();

  // 牌楼
  const ax = w * 0.815;
  const ay = h * 0.24;
  ctx.save();
  ctx.fillStyle = '#101012';
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.68)';
  ctx.lineWidth = 1.3;

  [-115, -62, 62, 115].forEach((dx) => {
    ctx.fillRect(ax + dx - 5, ay + 44, 10, 145);
    ctx.strokeRect(ax + dx - 5, ay + 44, 10, 145);
  });

  ctx.fillRect(ax - 62, ay + 46, 124, 34);
  ctx.strokeRect(ax - 62, ay + 46, 124, 34);
  ctx.strokeRect(ax - 34, ay + 53, 68, 22);

  ctx.beginPath();
  ctx.moveTo(ax - 126, ay + 12);
  ctx.quadraticCurveTo(ax - 75, ay + 14, ax - 54, ay - 26);
  ctx.lineTo(ax + 54, ay - 26);
  ctx.quadraticCurveTo(ax + 75, ay + 14, ax + 126, ay + 12);
  ctx.quadraticCurveTo(ax + 86, ay + 36, ax + 68, ay + 42);
  ctx.lineTo(ax - 68, ay + 42);
  ctx.quadraticCurveTo(ax - 86, ay + 36, ax - 126, ay + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 0.75;
  for (let i = -52; i <= 52; i += 9) {
    ctx.beginPath();
    ctx.moveTo(ax + i * 0.85, ay - 24);
    ctx.lineTo(ax + i * 1.45, ay + 24);
    ctx.stroke();
  }

  ctx.lineWidth = 1.2;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(ax + dir * 62, ay + 44);
    ctx.lineTo(ax + dir * 136, ay + 44);
    ctx.quadraticCurveTo(ax + dir * 158, ay + 56, ax + dir * 184, ay + 48);
    ctx.quadraticCurveTo(ax + dir * 148, ay + 74, ax + dir * 124, ay + 76);
    ctx.lineTo(ax + dir * 62, ay + 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 全画面唯一朱印
  ctx.fillStyle = '#A63B2A';
  ctx.fillRect(ax - 9, ay + 83, 18, 18);
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(ax - 6, ay + 86, 12, 12);
  ctx.restore();

  // 前景瓦房
  const houses: Array<[number, number, number, number, string]> = [
    [0.44, 0.62, 165, 84, 'rgba(217,210,197,0.36)'],
    [0.54, 0.59, 145, 76, 'rgba(217,210,197,0.38)'],
    [0.64, 0.6, 170, 88, 'rgba(217,210,197,0.42)'],
    [0.78, 0.64, 180, 92, 'rgba(217,210,197,0.42)'],
    [0.46, 0.72, 240, 118, 'rgba(217,210,197,0.52)'],
    [0.65, 0.71, 210, 108, 'rgba(217,210,197,0.5)'],
    [0.86, 0.68, 220, 112, 'rgba(217,210,197,0.54)'],
    [0.36, 0.83, 220, 115, 'rgba(217,210,197,0.56)'],
    [0.6, 0.86, 265, 132, 'rgba(217,210,197,0.62)'],
  ];
  houses.forEach(([fx, fy, fw, fh, col]) => drawTiledHouse(ctx, w * fx, h * fy, fw, fh, col));

  // 右下山石
  ctx.fillStyle = '#0d0d0f';
  ctx.strokeStyle = 'rgba(217, 210, 197, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(w * 0.87, h);
  ctx.lineTo(w * 0.92, h * 0.82);
  ctx.lineTo(w * 0.97, h * 0.78);
  ctx.lineTo(w, h * 0.73);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export const CityBackdrop: React.FC<{ className?: string; dim?: number }> = ({ className, dim = 0.55 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const paint = (): void => {
      const parent = canvas.parentElement;
      const cssW = parent?.clientWidth ?? window.innerWidth;
      const cssH = parent?.clientHeight ?? window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(cssW * dpr));
      canvas.height = Math.max(180, Math.floor(cssH * dpr));
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderArchway(ctx, cssW, cssH);
      if (dim > 0) {
        ctx.fillStyle = 'rgba(8, 8, 9, ' + String(dim) + ')';
        ctx.fillRect(0, 0, cssW, cssH);
      }
    };
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [dim]);

  return (
    <canvas
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
};
