import React from 'react';
import { FretFrame } from './FretFrame';

export interface PaperScrollModalProps {
  title?: string;
  kicker?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  width?: number | string;
  maxHeight?: number | string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * 折痕宣纸卷宗容器（朱批案牍 × 金石篆刻）：
 * 暖米灰旧宣纸质感 + 淡十字折痕 + FretFrame 四角回纹双线框 + 纸叠微影，
 * 与主界面暗底古舆罗盘形成强烈主次反差。
 */
export const PaperScrollModal: React.FC<PaperScrollModalProps> = ({
  title,
  kicker,
  headerRight,
  footer,
  width = 960,
  maxHeight,
  className,
  style,
  children,
}) => (
  <FretFrame
    tone="paper"
    cornerSize={16}
    className={`fs-scroll-modal${className ? ` ${className}` : ''}`}
    style={{ width, maxHeight, ...style }}
  >
    <div data-material="paper" className="fs-scroll-modal__inner">
      {/* 淡十字折痕水印 */}
      <span className="fs-scroll-modal__fold-h" aria-hidden="true" />
      <span className="fs-scroll-modal__fold-v" aria-hidden="true" />

      {title || kicker || headerRight ? (
        <header className="fs-scroll-modal__header">
          <div>
            {kicker ? <div className="fs-scroll-modal__kicker">{kicker}</div> : null}
            {title ? <h1 className="fs-scroll-modal__title">{title}</h1> : null}
          </div>
          {headerRight ? <div className="fs-scroll-modal__right">{headerRight}</div> : null}
        </header>
      ) : null}

      <div className="fs-scroll-modal__body">{children}</div>

      {footer ? <footer className="fs-scroll-modal__footer">{footer}</footer> : null}
    </div>
  </FretFrame>
);
