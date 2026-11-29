import React from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';
import type { ScreenProps } from './types';

export interface OpeningVnViewDTO {
  lines: string[];
  page: number;
  totalPages: number;
}

/** 序章：暗场 + 大字号独白 + 右下「点击继续」，整屏可点翻页。 */
export const OpeningVnScreen: React.FC<ScreenProps<OpeningVnViewDTO>> = ({
  view,
  onIntent,
}) => (
  <div
    className="fs-vn-stage"
    role="button"
    tabIndex={0}
    onClick={() => onIntent({ type: 'opening_next' })}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onIntent({ type: 'opening_next' });
      }
    }}
  >
    <CompassBackdrop opacity={0.7} />
    <div className="fs-vn-lines">
      {view.lines.map((line, i) => {
        const text = t(line);
        const isInstinct = text.startsWith('【本能】');
        return (
          <p
            key={`${view.page}-${i}`}
            className={`fs-vn-line${isInstinct ? ' fs-vn-line--instinct' : ''}`}
            style={{ animationDelay: `${i * 0.18}s` }}
          >
            {text}
          </p>
        );
      })}
    </div>
    <div className="fs-vn-foot">
      <span className="fs-vn-progress">
        {view.page + 1} / {view.totalPages}
      </span>
      <span className="fs-vn-next">
        {t('点击继续')}
        <span className="fs-vn-next__rule" aria-hidden="true" />
      </span>
    </div>
  </div>
);

OpeningVnScreen.displayName = 'OpeningVnScreen';
