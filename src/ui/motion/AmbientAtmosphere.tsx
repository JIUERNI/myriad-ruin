import React from 'react';

export interface AmbientAtmosphereProps {
  /** 'map' = drifting mist bands + active node lantern glow; 'title' = moonlit cold mist + seal ember */
  mode?: 'map' | 'title';
  /** Optional lantern anchor in % for candlelight flicker */
  lanternX?: number;
  lanternY?: number;
  className?: string;
}

/**
 * 轻量级环境氛围动态层（纯 GPU transform/opacity 合成，遵守 prefers-reduced-motion）：
 * - 缓慢流动的水平雾带（两层视差）
 * - 烛火 / 灯笼微弱呼吸暖光
 * - 极淡浮尘微光
 */
export const AmbientAtmosphere: React.FC<AmbientAtmosphereProps> = ({
  mode = 'map',
  lanternX = 50,
  lanternY = 50,
  className,
}) => (
  <div
    className={`fs-ambient fs-ambient--${mode}${className ? ` ${className}` : ''}`}
    aria-hidden="true"
  >
    {/* 两层缓慢横移的空气雾带 */}
    <div className="fs-ambient__mist fs-ambient__mist--far" />
    <div className="fs-ambient__mist fs-ambient__mist--near" />

    {/* 烛火 / 牌楼朱印微弱呼吸暖光 */}
    <div
      className="fs-ambient__lantern"
      style={{ left: `${lanternX}%`, top: `${lanternY}%` }}
    />

    {/* 第二处远景微冷天光呼吸 */}
    <div className="fs-ambient__skylight" />
  </div>
);
