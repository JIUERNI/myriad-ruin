import React, { useState } from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';
import { FretFrame, Seal, Toggle } from '../components';
import type { PauseMenuViewDTO, ScreenProps } from './types';

/**
 * 11. PauseMenuScreen（暂停菜单）：
 * 极简暗底古舆罗盘 + 左上「第 X 月 · 暂停」+ 左中竖列回纹宽按钮 + 底部轻声效与存档注记
 */
export const PauseMenuScreen: React.FC<ScreenProps<PauseMenuViewDTO>> = ({ view, onIntent }) => {
  const [music, setMusic] = useState(view.musicOn);
  const [sfx, setSfx] = useState(view.sfxOn);

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.9} />
      <div className="fs-stage-scrim" />

      {/* 左上极简月次暂停标题 */}
      <header className="fs-pause-head">
        <Seal text="歇" size="sm" variant="cinnabar" seed="pause-seal" />
        <div>
          <div className="fs-page-topbar__kicker">{t('卷宗暂歇 · 存档与设置')}</div>
          <h1 className="fs-pause-title">{t('第 {n} 月 · 暂停', { n: view.month }).replace('{n}', String(view.month))}</h1>
        </div>
      </header>

      {/* 左中一竖列回纹宽按钮 */}
      <nav className="fs-pause-nav" aria-label={t('暂停菜单')}>
        <FretFrame
          as="button"
          tone="accent"
          interactive
          active
          cornerSize={11}
          className="fs-fret-btn fs-fret-btn--accent"
          onClick={() => onIntent({ type: 'resume_requested' })}
        >
          <span className="fs-fret-btn__inner">{t('继续此局')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'save_export' })}
        >
          <span className="fs-fret-btn__inner">{t('导出存档')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'save_import' })}
        >
          <span className="fs-fret-btn__inner">{t('导入存档')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'toggle_locale' })}
        >
          <span className="fs-fret-btn__inner">
            {view.locale === 'zh' ? '语言切换 · 中文 / EN' : 'Language · EN / 中文'}
          </span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'open_saveload' })}
        >
          <span className="fs-fret-btn__inner">{t('存档 / 读档')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'open_items' })}
        >
          <span className="fs-fret-btn__inner">{t('道具 · 器物在此使用')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'open_settings' })}
        >
          <span className="fs-fret-btn__inner">{t('设置')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'return_to_main_menu' })}
        >
          <span className="fs-fret-btn__inner" style={{ color: 'var(--fs-vermilion)' }}>
            {t('返回主界面')}
          </span>
        </FretFrame>
      </nav>

      {/* 底部轻存档时间与声效开关 */}
      <footer className="fs-pause-meta">
        <div
          className="fs-mono"
          style={{ fontSize: '0.76rem', color: 'rgba(var(--fs-silk-rgb), 0.56)' }}
        >
          {t('本地存档：')}{view.lastSavedText}
        </div>
        <div className="fs-pause-toggles">
          <Toggle checked={music} onChange={setMusic} label={t('古琴乐声')} />
          <Toggle checked={sfx} onChange={setSfx} label={t('落子声效')} />
        </div>
      </footer>
    </div>
  );
};
