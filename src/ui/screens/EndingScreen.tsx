import React from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';

export interface EndingViewDTO {
  month: number;
  category: 'victory' | 'pseudo' | 'defeat';
  title: string;
  outcomeName: string;
  body: string[];
}

/** 结局：整屏水墨 + 「结局 / 标题 / 正文 / 点击继续」。 */
export const EndingScreen: React.FC<{
  view: EndingViewDTO;
  onIntent: (intent: { type: 'return_to_main_menu' }) => void;
}> = ({ view, onIntent }) => (
  <div
    className="fs-ending-stage"
    role="button"
    tabIndex={0}
    onClick={() => onIntent({ type: 'return_to_main_menu' })}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onIntent({ type: 'return_to_main_menu' });
      }
    }}
  >
    <CompassBackdrop opacity={0.85} />
    <div className="fs-ending-inner">
      <span className="fs-ending-kicker">{t('结局')}</span>
      <h1 className={`fs-ending-title fs-ending-title--${view.category}`}>{view.title}</h1>
      <div className="fs-ending-body">
        {view.body.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <span className="fs-ending-hint">
        {t('点击继续')}
        <span className="fs-ending-hint__rule" aria-hidden="true" />
      </span>
    </div>
    <span className="fs-ending-seal" aria-hidden="true">
      {view.outcomeName.slice(0, 1)}
    </span>
  </div>
);

EndingScreen.displayName = 'EndingScreen';
