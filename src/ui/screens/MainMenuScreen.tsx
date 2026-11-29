import React from 'react';
import { t } from '../../i18n';
import { Icon } from '../art';
import { FretFrame, Seal } from '../components';
import type { MainMenuViewDTO, ScreenProps } from './types';

/**
 * 1. MainMenuScreen（主标题界面）：
 * 极简暗底古舆罗盘（无繁杂建筑插画）+ 大字宋体标题与朱红篆印 + 左列四枚回纹宽按钮
 */
export const MainMenuScreen: React.FC<ScreenProps<MainMenuViewDTO>> = ({ view, onIntent }) => (
  <div className="fs-gm-stage">
    <div className="fs-mm-bg" aria-hidden="true" />
    <div className="fs-mm-bg-scrim" aria-hidden="true" />

    <div className="fs-mm-layout">
      <div className="fs-mm-header">
        <div className="fs-mm-kicker">{`MYRIAD RUIN // ${t('潜伏旧案卷宗')}`}</div>
        <div className="fs-mm-title-row">
          <h1 className="fs-mm-title">{t('繁生千相')}</h1>
          <Seal text="繁生千相" size="md" variant="cinnabar" seed="title-seal" />
        </div>
        <div className="fs-mm-rule">
          <Icon name="diamond" width={20} height={8} />
        </div>
        <div className="fs-mm-sub">{t('中式志怪 · 旧案卷宗潜伏博弈')}</div>
      </div>

      <nav className="fs-mm-nav" aria-label={t('主菜单')}>
        <FretFrame
          as="button"
          tone="accent"
          interactive
          active
          cornerSize={11}
          className="fs-fret-btn fs-fret-btn--accent"
          onClick={() => onIntent({ type: 'new_run' })}
        >
          <span className="fs-fret-btn__inner">{t('开始新局')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive={view.hasSave}
          disabled={!view.hasSave}
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'continue_run' })}
        >
          <span className="fs-fret-btn__inner">{t('继续旧档')}</span>
        </FretFrame>

        <FretFrame
          as="button"
          tone="dark"
          interactive
          cornerSize={11}
          className="fs-fret-btn"
          onClick={() => onIntent({ type: 'tutorial_start' })}
        >
          <span className="fs-fret-btn__inner">{t('初入指引')}</span>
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
            {view.locale === 'zh' ? `${t('语言')}：${t('中文')} / EN` : `Language: EN / ${t('中文')}`}
          </span>
        </FretFrame>
      </nav>

      {view.hasSave && view.saveSummary ? (
        <div className="fs-mm-save">{t('旧档记录：')}{view.saveSummary}</div>
      ) : null}
    </div>

    <div className="fs-mm-foot">
      <span>{view.versionLabel}</span>
      <span>{t('单机离线版 · LOCAL ARCHIVE READY')}</span>
    </div>
  </div>
);
