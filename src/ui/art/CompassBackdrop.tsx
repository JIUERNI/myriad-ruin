import React from 'react';

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

export interface CompassBackdropProps {
  className?: string;
  /** Overall opacity multiplier (default 1; internal lines are already calibrated to 4%–14%) */
  opacity?: number;
}

/**
 * 极淡「古舆罗盘」暗底（纯矢量 SVG，1600×900 逻辑画布居中辐射）：
 * 透明度严格控制在 5%–11%，提供精密东方秩序感而不抢前景视觉重心。
 */
export const CompassBackdrop: React.FC<CompassBackdropProps> = ({ className, opacity = 1 }) => {
  const cx = 800;
  const cy = 398;

  const spokes = Array.from({ length: 12 }, (_, i) => {
    const deg = i * 30 - 90;
    const rad = (deg * Math.PI) / 180;
    return {
      idx: i,
      branch: BRANCHES[i]!,
      x1: cx + Math.cos(rad) * 108,
      y1: cy + Math.sin(rad) * 108,
      x2: cx + Math.cos(rad) * 610,
      y2: cy + Math.sin(rad) * 610,
      lx: cx + Math.cos(rad) * 468,
      ly: cy + Math.sin(rad) * 468,
    };
  });

  const ticks = Array.from({ length: 72 }, (_, i) => {
    const rad = ((i * 5 - 90) * Math.PI) / 180;
    const isMajor = i % 6 === 0;
    const r1 = isMajor ? 432 : 439;
    const r2 = 446;
    return {
      i,
      x1: cx + Math.cos(rad) * r1,
      y1: cy + Math.sin(rad) * r1,
      x2: cx + Math.cos(rad) * r2,
      y2: cy + Math.sin(rad) * r2,
      major: isMajor,
    };
  });

  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`fs-compass-bg${className ? ` ${className}` : ''}`}
      style={opacity !== 1 ? { opacity } : undefined}
    >
      <defs>
        <radialGradient id="fs-compass-glow" cx="50%" cy="44%" r="54%">
          <stop offset="0%" stopColor="#D9D2C5" stopOpacity="0.06" />
          <stop offset="55%" stopColor="#D9D2C5" stopOpacity="0.015" />
          <stop offset="100%" stopColor="#121213" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 极微弱中心暖雾晕 */}
      <rect x="0" y="0" width="1600" height="900" fill="url(#fs-compass-glow)" />

      {/* 淡极经纬细线 */}
      <g stroke="#D9D2C5" strokeOpacity="0.042" strokeWidth="1">
        {[200, 400, 600, 800, 1000, 1200, 1400].map((x) => (
          <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={900} />
        ))}
        {[150, 300, 450, 600, 750].map((y) => (
          <line key={`hy-${y}`} x1={0} y1={y} x2={1600} y2={y} />
        ))}
      </g>

      {/* 主十字轴线 */}
      <g stroke="#D9D2C5" strokeOpacity="0.075" strokeWidth="1">
        <line x1={cx} y1={48} x2={cx} y2={852} />
        <line x1={80} y1={cy} x2={1520} y2={cy} />
      </g>

      {/* 同心罗盘圆环 */}
      <g fill="none" stroke="#D9D2C5">
        <circle cx={cx} cy={cy} r={108} strokeOpacity="0.09" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={220} strokeOpacity="0.07" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={332} strokeOpacity="0.075" strokeWidth="1" strokeDasharray="4 8" />
        <circle cx={cx} cy={cy} r={446} strokeOpacity="0.105" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={492} strokeOpacity="0.065" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={610} strokeOpacity="0.05" strokeWidth="1" />
      </g>

      {/* 内盘双菱方位框 */}
      <polygon
        points={`${cx},${cy - 108} ${cx + 108},${cy} ${cx},${cy + 108} ${cx - 108},${cy}`}
        fill="none"
        stroke="#8C5A3C"
        strokeOpacity="0.11"
        strokeWidth="1"
      />

      {/* 十二方位放射细线与地支暗刻 */}
      <g>
        {spokes.map((s) => (
          <React.Fragment key={s.idx}>
            <line
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke="#D9D2C5"
              strokeOpacity="0.052"
              strokeWidth="1"
            />
            <text
              x={s.lx}
              y={s.ly}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#D9D2C5"
              fillOpacity="0.11"
              fontSize="13"
              fontFamily='"Noto Serif SC", "Songti SC", serif'
            >
              {s.branch}
            </text>
          </React.Fragment>
        ))}
      </g>

      {/* 72 分度精密刻度 */}
      <g stroke="#D9D2C5">
        {ticks.map((tk) => (
          <line
            key={tk.i}
            x1={tk.x1}
            y1={tk.y1}
            x2={tk.x2}
            y2={tk.y2}
            strokeOpacity={tk.major ? 0.14 : 0.065}
            strokeWidth={tk.major ? 1.1 : 0.75}
          />
        ))}
      </g>

      {/* 全幅外围极淡边栏细框（与 1600×900 舞台呼应） */}
      <rect
        x="16"
        y="16"
        width="1568"
        height="868"
        fill="none"
        stroke="#D9D2C5"
        strokeOpacity="0.075"
        strokeWidth="1"
      />
    </svg>
  );
};
