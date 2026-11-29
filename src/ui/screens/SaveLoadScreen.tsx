import React from 'react';
import { t } from '../../i18n';

export interface SaveSlotRow {
  slot: 1 | 2 | 3;
  savedAt: string;
  month: number;
  factionName: string;
}

/** 存档 / 读档：三槽并列。 */
export const SaveLoadScreen: React.FC<{
  slots: Array<SaveSlotRow | null>;
  onIntent: (intent:
    | { type: 'save_to_slot'; slot: 1 | 2 | 3 }
    | { type: 'load_from_slot'; slot: 1 | 2 | 3 }
    | { type: 'close_overlay' }) => void;
}> = ({ slots, onIntent }) => (
  <div className="fs-save-stage">
    <div className="fs-save-book">
      <section className="fs-save-col">
        <h2>{t('存档')}</h2>
        {slots.map((row, i) => {
          const slot = (i + 1) as 1 | 2 | 3;
          return (
            <div key={`save-${slot}`} className="fs-save-row">
              <span className="fs-save-index">{['一', '二', '三'][i]}</span>
              <span className="fs-save-text">
                <span className="fs-save-main">{row ? `${row.factionName} · ${t('第 %d 月', row.month)}` : t('空')}</span>
                <span className="fs-save-time">{row ? row.savedAt.slice(0, 16).replace('T', ' ') : '—'}</span>
              </span>
              <button type="button" className="fs-save-btn" onClick={() => onIntent({ type: 'save_to_slot', slot })}>
                {t('存')}
              </button>
            </div>
          );
        })}
      </section>

      <section className="fs-save-col">
        <h2>{t('读档')}</h2>
        {slots.map((row, i) => {
          const slot = (i + 1) as 1 | 2 | 3;
          return (
            <div key={`load-${slot}`} className="fs-save-row">
              <span className="fs-save-index">{['一', '二', '三'][i]}</span>
              <span className="fs-save-text">
                <span className="fs-save-main">{row ? `${row.factionName} · ${t('第 %d 月', row.month)}` : t('空')}</span>
                <span className="fs-save-time">{row ? row.savedAt.slice(0, 16).replace('T', ' ') : '—'}</span>
              </span>
              <button
                type="button"
                className="fs-save-btn"
                disabled={!row}
                onClick={() => onIntent({ type: 'load_from_slot', slot })}
              >
                {t('读')}
              </button>
            </div>
          );
        })}
      </section>
    </div>
    <button type="button" className="fs-save-back" onClick={() => onIntent({ type: 'close_overlay' })}>
      {t('返回')}
    </button>
  </div>
);

SaveLoadScreen.displayName = 'SaveLoadScreen';
