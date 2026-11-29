import React from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';

export interface SettingsViewDTO {
  locale: 'zh' | 'en';
  musicVolume: number;
  sfxVolume: number;
}

/** 设置：宣纸面板 + 音乐/音效滑条 + 语言。 */
export const SettingsScreen: React.FC<{
  view: SettingsViewDTO;
  onIntent: (intent: {
    type: 'set_music_volume' | 'set_sfx_volume';
    value: number;
  } | { type: 'toggle_locale' } | { type: 'close_overlay' }) => void;
}> = ({ view, onIntent }) => (
  <div className="fs-settings-stage">
    <CompassBackdrop opacity={0.45} />
    <div className="fs-settings-paper">
      <h1 className="fs-settings-title">{t('设置')}</h1>
      <div className="fs-settings-rule" />

      <label className="fs-settings-row">
        <span className="fs-settings-label">{t('音乐')}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(view.musicVolume * 100)}
          onChange={(e) => onIntent({ type: 'set_music_volume', value: Number(e.target.value) / 100 })}
        />
        <span className="fs-settings-value">{Math.round(view.musicVolume * 100)}</span>
      </label>

      <label className="fs-settings-row">
        <span className="fs-settings-label">{t('音效')}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(view.sfxVolume * 100)}
          onChange={(e) => onIntent({ type: 'set_sfx_volume', value: Number(e.target.value) / 100 })}
        />
        <span className="fs-settings-value">{Math.round(view.sfxVolume * 100)}</span>
      </label>

      <div className="fs-settings-row fs-settings-row--static">
        <span className="fs-settings-label">{t('语言')}</span>
        <button type="button" className="fs-settings-lang" onClick={() => onIntent({ type: 'toggle_locale' })}>
          {view.locale === 'zh' ? '中文 / EN' : 'EN / 中文'}
        </button>
      </div>

      <button type="button" className="fs-settings-back" onClick={() => onIntent({ type: 'close_overlay' })}>
        {t('返回')}
      </button>
    </div>
  </div>
);

SettingsScreen.displayName = 'SettingsScreen';
