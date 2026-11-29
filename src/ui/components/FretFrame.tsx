import React from 'react';

export type FretFrameTone = 'dark' | 'paper' | 'accent';

export interface FretFrameProps extends React.HTMLAttributes<HTMLElement> {
  tone?: FretFrameTone;
  dashed?: boolean;
  interactive?: boolean;
  active?: boolean;
  disabled?: boolean;
  as?: 'div' | 'button';
  cornerSize?: number;
  children?: React.ReactNode;
}

const CornerSvg: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br'; size: number }> = ({
  position,
  size,
}) => {
  const deg =
    position === 'tl' ? 0 : position === 'tr' ? 90 : position === 'br' ? 180 : 270;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`fs-fret__corner fs-fret__corner--${position}`}
      style={{ transform: deg ? `rotate(${deg}deg)` : undefined }}
    >
      {/* 精准中式回字角饰（外折线 + 内回折钩） */}
      <path
        d="M1 15 V1 H15 M1 9 H9 V1 M5 5 H12 V12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
};

/**
 * 中式四角回纹细框容器（朱批案牍 × 金石篆刻全站统一语言）：
 * 1px 外框 + 1px 嵌套内框 + 精准 SVG 四角回纹，支持 dark / paper / accent 三色调。
 */
export const FretFrame: React.FC<FretFrameProps> = ({
  tone = 'dark',
  dashed = false,
  interactive = false,
  active = false,
  disabled = false,
  as = 'div',
  cornerSize = 13,
  className,
  children,
  ...rest
}) => {
  const classes = [
    'fs-fret',
    `fs-fret--${tone}`,
    dashed ? 'is-dashed' : '',
    interactive ? 'is-interactive' : '',
    active ? 'is-active' : '',
    disabled ? 'is-disabled' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <CornerSvg position="tl" size={cornerSize} />
      <CornerSvg position="tr" size={cornerSize} />
      <CornerSvg position="bl" size={cornerSize} />
      <CornerSvg position="br" size={cornerSize} />
      <span className="fs-fret__inner-frame" aria-hidden="true" />
      <div className="fs-fret__content">{children}</div>
    </>
  );

  if (as === 'button') {
    const btnProps = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
    return (
      <button type={btnProps.type ?? 'button'} disabled={disabled} className={classes} {...btnProps}>
        {inner}
      </button>
    );
  }

  return (
    <div className={classes} aria-disabled={disabled || undefined} {...rest}>
      {inner}
    </div>
  );
};
