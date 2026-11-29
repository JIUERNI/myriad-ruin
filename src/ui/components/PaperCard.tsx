import React, { useCallback } from 'react';
import {
  ProceduralCanvas,
  paintUnfinishedSilhouette,
  renderBurnedCard,
  renderCardIllustration,
  type BurnedCardVariant,
  type CardArtFaction,
  type CardArtType,
  type SeedInput,
} from '../art';

export type PaperCardSurface = 'silk' | 'burned';
export type PaperCardVisualState = 'default' | 'selected' | 'dim' | 'back' | 'bursted';

/** 卡面左上/右上的短标注：费用、张数、段位等 */
export interface PaperCardMark {
  text: string;
  /** accent 用朱红，ink 用墨色，muted 用淡墨 */
  tone?: 'ink' | 'accent' | 'muted';
}

export interface PaperCardProps {
  title: string;
  description?: string;
  effectText?: string;
  badge?: string;
  surface?: PaperCardSurface;
  visualState?: PaperCardVisualState;
  cardType?: CardArtType;
  subtype?: string;
  faction?: CardArtFaction;
  seed?: SeedInput;
  showIllustration?: boolean;
  sealChar?: string;
  /**
   * 人物卡定义 ID：给 person/contact 卡时，画心优先用人物立绘，
   * 缺图回落「未画完的剪影」。
   */
  portraitCardId?: string;
  /** 卡面角标（费用/时机），最多两个 */
  marks?: PaperCardMark[];
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

const TYPE_GLYPH: Record<CardArtType, string> = {
  action: '令',
  dark: '暗',
  faction_face_up: '牌',
  item: '物',
  person: '人',
  contact: '脉',
  event: '事',
  empty: '空',
};

export const PaperCard = React.forwardRef<HTMLDivElement, PaperCardProps>(
  (
    {
      title,
      description,
      effectText,
      badge,
      surface = 'silk',
      visualState = 'default',
      cardType = 'action',
      subtype,
      faction = 'neutral',
      seed = title,
      showIllustration = true,
      sealChar = '繁',
      portraitCardId,
      marks,
      onClick,
      className,
      style,
    },
    ref,
  ) => {
    const isBack = visualState === 'back';
    const isBursted = visualState === 'bursted';
    const useBurnedCanvas = surface === 'burned' || isBack || isBursted;
    const burnedVariant: BurnedCardVariant = isBack ? 'back' : isBursted ? 'bursted' : 'front';
    const isPerson = cardType === 'person' || cardType === 'contact';

    const drawBurnedBg = useCallback(
      (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        renderBurnedCard(ctx, w, h, { seed, variant: burnedVariant, sealChar });
      },
      [seed, burnedVariant, sealChar],
    );

    const drawArt = useCallback(
      (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        renderCardIllustration(ctx, w, h, { cardType, subtype, faction, seed });
      },
      [cardType, subtype, faction, seed],
    );

    const drawPortrait = useCallback(
      (ctx: CanvasRenderingContext2D, w: number, h: number) => {
        if (portraitCardId) {
          paintUnfinishedSilhouette(ctx, w, h, { seed: portraitCardId, faction });
          return;
        }
        renderCardIllustration(ctx, w, h, { cardType, subtype, faction, seed });
      },
      [portraitCardId, faction, cardType, subtype, seed],
    );

    const classes = [
      'fs-card',
      useBurnedCanvas ? 'fs-card--burned' : 'fs-card--silk',
      `fs-card--type-${cardType}`,
      `fs-card--faction-${faction}`,
      cardType === 'dark' ? 'fs-card--dark-type' : '',
      isPerson ? 'fs-card--person' : '',
      visualState === 'selected' ? 'is-selected' : '',
      visualState === 'dim' ? 'is-dim' : '',
      isBursted ? 'is-bursted' : '',
      onClick ? 'is-interactive' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        ref={ref}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        className={classes}
        style={style}
        onClick={onClick}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
      >
        {useBurnedCanvas ? (
          <ProceduralCanvas
            cacheKey={`burned-card-${burnedVariant}-${sealChar}-${String(seed)}`}
            width={150}
            height={220}
            draw={drawBurnedBg}
            className="fs-card__canvas-bg"
          />
        ) : null}

        {!isBack ? (
          <div className="fs-card__content">
            <div className="fs-card__head">
              <span className="fs-card__glyph" aria-hidden="true">
                {TYPE_GLYPH[cardType]}
              </span>
              <div className="fs-card__title">{title}</div>
              {badge ? <span className="fs-card__badge">{badge}</span> : null}
            </div>

            {showIllustration && !isBursted ? (
              <div className={`fs-card__art${isPerson ? ' fs-card__art--portrait' : ''}`}>
                {isPerson && portraitCardId ? (
                  <ProceduralCanvas
                    cacheKey={`card-portrait-${portraitCardId}`}
                    width={130}
                    height={92}
                    draw={drawPortrait}
                    style={{ width: '100%', height: '100%' }}
                  />
                ) : (
                  <ProceduralCanvas
                    cacheKey={`card-art-${cardType}-${subtype ?? ''}-${faction}-${String(seed)}`}
                    width={130}
                    height={isPerson ? 92 : 76}
                    draw={drawArt}
                    style={{ width: '100%', height: '100%' }}
                  />
                )}
              </div>
            ) : null}

            {description ? <div className="fs-card__desc">{description}</div> : null}
            {effectText ? <div className="fs-card__effect">{effectText}</div> : null}
          </div>
        ) : null}

        {marks && marks.length > 0 ? (
          <div className="fs-card__marks" aria-hidden="true">
            {marks.slice(0, 2).map((m, i) => (
              <span
                key={`${m.text}-${i}`}
                className={`fs-card__mark fs-card__mark--${m.tone ?? 'ink'}`}
              >
                {m.text}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  },
);

PaperCard.displayName = 'PaperCard';
