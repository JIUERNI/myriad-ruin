import React from 'react';
import { Icon } from '../art';

export type PanelMaterial = 'dark' | 'paper';
export type PanelVariant = 'modal' | 'header' | 'tooltip' | 'sheet' | 'notepad';

export interface PanelProps {
  material?: PanelMaterial;
  variant?: PanelVariant;
  title?: string;
  kicker?: string;
  corners?: boolean;
  doubleFrame?: boolean;
  divider?: boolean;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({
  material,
  variant = 'modal',
  title,
  kicker,
  corners,
  doubleFrame,
  divider = false,
  headerRight,
  footer,
  className,
  style,
  children,
}) => {
  const resolvedMaterial: PanelMaterial =
    material ?? (variant === 'sheet' || variant === 'notepad' ? 'paper' : 'dark');
  const showCorners = corners ?? resolvedMaterial === 'dark';
  const showDoubleFrame = doubleFrame ?? resolvedMaterial === 'dark';

  const classes = [
    'fs-panel',
    resolvedMaterial === 'dark' ? 'fs-surface-woven' : 'fs-surface-paper',
    showDoubleFrame ? 'fs-double-frame' : '',
    showCorners ? 'fs-fret-corners' : '',
    variant === 'tooltip' ? 'fs-panel--tooltip' : '',
    variant === 'notepad' ? 'fs-panel--notepad' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div data-material={resolvedMaterial} className={classes} style={style}>
      {showCorners ? (
        <>
          <i className="fs-fret-corner fs-fret-corner--tl" aria-hidden="true" />
          <i className="fs-fret-corner fs-fret-corner--tr" aria-hidden="true" />
          <i className="fs-fret-corner fs-fret-corner--bl" aria-hidden="true" />
          <i className="fs-fret-corner fs-fret-corner--br" aria-hidden="true" />
        </>
      ) : null}

      {title || kicker || headerRight || divider ? (
        <div className="fs-panel__header">
          {kicker ? <div className="fs-panel__kicker">{kicker}</div> : null}
          {title || headerRight ? (
            <div className="fs-panel__title-row">
              {title ? <div className="fs-panel__title">{title}</div> : <span />}
              {headerRight}
            </div>
          ) : null}
          {divider ? (
            <div className="fs-divider-ornament" aria-hidden="true">
              <Icon name="diamond" width={24} height={10} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="fs-panel__body">{children}</div>

      {footer ? <div className="fs-panel__footer">{footer}</div> : null}
    </div>
  );
};
