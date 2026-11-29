import React, { useCallback, useMemo, useState } from 'react';
import {
  ProceduralCanvas,
  paintUnfinishedSilhouette,
  portraitUrl,
  type CardArtFaction,
  type PortraitVariant,
} from '../art';

export interface PersonPortraitProps {
  /** 人物卡定义 ID，如 card.person.yiti.tie_shou */
  cardId: string;
  /** 立绘未就绪时的程序化剪影种子（默认用 cardId） */
  seed?: string;
  faction?: CardArtFaction;
  /** 立绘用途：scene = 人物页暗场（透明线稿），card = 卡面（原图） */
  variant?: PortraitVariant;
  /** 画布像素尺寸；CSS 负责实际显示尺寸 */
  width?: number;
  height?: number;
  /** 图片 alt，默认留空（纯装饰） */
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 人物立绘：真图优先，缺图/加载失败自动回落到「未画完的剪影」。
 * file:// 下 <img> 加载失败会走到 onError，所以离线也能安全降级。
 */
export const PersonPortrait: React.FC<PersonPortraitProps> = ({
  cardId,
  seed,
  faction = 'neutral',
  variant = 'card',
  width = 220,
  height = 300,
  alt = '',
  className,
  style,
}) => {
  const url = useMemo(() => portraitUrl(cardId, variant), [cardId, variant]);
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(url) && !failed;
  /** JPG 立绘是「暗底线稿」，用 screen 混色把黑底溶进暗场；PNG 抠图按原样叠 */
  const isLineArt = variant === 'card' && Boolean(url && /\.jpe?g$/i.test(url));

  const drawSilhouette = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      paintUnfinishedSilhouette(ctx, w, h, { seed: seed ?? cardId, faction });
    },
    [seed, cardId, faction],
  );

  return (
    <div
      className={`fs-portrait${showImage ? ' fs-portrait--photo' : ' fs-portrait--silhouette'}${isLineArt ? ' fs-portrait--lineart' : ''}${className ? ` ${className}` : ''}`}
      style={style}
      data-portrait-id={cardId}
    >
      {showImage && url ? (
        <img
          className="fs-portrait__img"
          src={url}
          alt={alt}
          draggable={false}
          loading="eager"
          onError={() => setFailed(true)}
        />
      ) : (
        <ProceduralCanvas
          cacheKey={`portrait-silhouette-${cardId}`}
          width={width}
          height={height}
          draw={drawSilhouette}
          className="fs-portrait__canvas"
          style={{ width: '100%', height: '100%' }}
        />
      )}
      <span className="fs-portrait__vignette" aria-hidden="true" />
    </div>
  );
};

PersonPortrait.displayName = 'PersonPortrait';
