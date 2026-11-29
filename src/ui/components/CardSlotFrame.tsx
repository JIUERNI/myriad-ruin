import React from 'react';
import { Icon } from '../art';
import { FretFrame, type FretFrameTone } from './FretFrame';
import { PaperCard, type PaperCardProps } from './PaperCard';

export type CardSlotFrameState = 'empty' | 'hover-place' | 'filled' | 'locked';

export interface CardSlotFrameProps {
  slotId?: string;
  state: CardSlotFrameState;
  dropState?: 'none' | 'valid' | 'invalid';
  tone?: FretFrameTone;
  /** Large muted center seal character in empty state */
  glyph?: string;
  title: string;
  subtitle?: string;
  /** Optional embedded PaperCard rendered directly inside the vertical slot when filled */
  card?: Omit<PaperCardProps, 'visualState' | 'onClick'> | null;
  /** Optional withdraw action shown when card is staged */
  onWithdraw?: () => void;
  onClick?: () => void;
  className?: string;
}

/**
 * 竖版牌位卡框（156 × 216px）：
 * 贴合真实纸牌竖向比例——空态为虚线回纹牌框 + 居中印记与动作名；
 * 暂存/已放态直接内嵌实体 PaperCard + 朱红框边与「撤回」按钮；支持点击与拖拽置入。
 */
export const CardSlotFrame: React.FC<CardSlotFrameProps> = ({
  slotId,
  state,
  dropState = 'none',
  tone = 'dark',
  glyph = '位',
  title,
  subtitle,
  card,
  onWithdraw,
  onClick,
  className,
}) => {
  const isLocked = state === 'locked';
  const isFilled = state === 'filled';
  const isHighlighted = state === 'hover-place' || dropState === 'valid';

  return (
    <div className={`fs-cslot-wrap${className ? ` ${className}` : ''}`}>
      <FretFrame
        tone={isFilled ? 'accent' : tone}
        dashed={!isFilled && !isHighlighted}
        interactive={!isLocked && Boolean(onClick)}
        active={isHighlighted || isFilled}
        disabled={isLocked}
        cornerSize={12}
        data-drop-slot={!isLocked ? slotId : undefined}
        className={`fs-cslot${isFilled ? ' is-filled' : ''}${dropState === 'invalid' ? ' is-invalid' : ''}`}
        onClick={!isLocked ? onClick : undefined}
      >
        {isFilled && card ? (
          <div className="fs-cslot__card-host">
            <PaperCard
              {...card}
              visualState="selected"
              style={{ width: 140, height: 200 }}
            />
            {onWithdraw ? (
              <button
                type="button"
                className="fs-cslot__withdraw"
                onClick={(e) => {
                  e.stopPropagation();
                  onWithdraw();
                }}
              >
                撤回
              </button>
            ) : null}
          </div>
        ) : (
          <div className="fs-cslot__empty">
            <svg viewBox="0 0 112 144" className="fs-cslot__watermark" aria-hidden="true">
              <circle cx="56" cy="64" r="30" fill="none" stroke="currentColor" strokeWidth="0.9" />
              <line x1="56" y1="22" x2="56" y2="106" stroke="currentColor" strokeWidth="0.7" />
              <line x1="20" y1="64" x2="92" y2="64" stroke="currentColor" strokeWidth="0.7" />
            </svg>

            {isLocked ? (
              <span className="fs-cslot__lock">
                <Icon name="lock" size={18} />
              </span>
            ) : (
              <span className="fs-cslot__glyph" aria-hidden="true">
                {glyph}
              </span>
            )}

            <div className="fs-cslot__title">{title}</div>
            {subtitle ? <div className="fs-cslot__sub">{subtitle}</div> : null}
          </div>
        )}
      </FretFrame>
    </div>
  );
};
