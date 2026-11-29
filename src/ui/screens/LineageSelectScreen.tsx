import React, { useState } from 'react';
import { t } from '../../i18n';
import { CityBackdrop } from '../art';
import { Button, FretFrame, PaperScrollModal, Seal } from '../components';
import { PageTransition } from '../motion';
import type { LineageSelectViewDTO, ScreenProps } from './types';

/**
 * 2. LineageSelectScreen（开局 / 家世选择）：
 * 暗底古舆罗盘 + 顶部 3 势力回纹切换 + 4 张并列折痕宣纸竖卡 + 折痕宣纸开局序幕卷宗
 */
export const LineageSelectScreen: React.FC<ScreenProps<LineageSelectViewDTO>> = ({
  view,
  onIntent,
}) => {
  const [selectedFaction, setSelectedFaction] = useState<string>(view.originFactions[0]?.id ?? 'yiti');
  const [selectedLineage, setSelectedLineage] = useState<string>(view.lineages[0]?.lineageId ?? '');
  const [vnOpen, setVnOpen] = useState(false);
  const [vnPage, setVnPage] = useState(0);

  const currentVn = view.openingVnPages[vnPage] ?? view.openingVnPages[0];
  const isLastVn = vnPage >= view.openingVnPages.length - 1;

  return (
    <div className="fs-gm-stage">
      <CityBackdrop />

      {/* 极简单行顶栏 */}
      <header className="fs-page-topbar">
        <div className="fs-page-topbar__left">
          <Seal text="始" size="xs" variant="cinnabar" seed="lineage-start" />
          <div>
            <div className="fs-page-topbar__kicker">{t('启局卷宗 · 择定初涉势力与身世残卷')}</div>
            <h1 className="fs-page-topbar__title">{t('择定出身与家世')}</h1>
          </div>
        </div>
        <div className="fs-page-topbar__right">
          <Button variant="small" onClick={() => onIntent({ type: 'navigate', page: 'MainMenu' })}>
            {t('返回主界面')}
          </Button>
        </div>
      </header>

      {!vnOpen ? (
        <div className="fs-lin-body">
          {/* 顶部：3 势力横向回纹切换 */}
          <div className="fs-lin-factions">
            {view.originFactions.map((fac) => {
              const active = selectedFaction === fac.id;
              return (
                <FretFrame
                  key={fac.id}
                  as="button"
                  tone={active ? 'accent' : 'dark'}
                  interactive
                  active={active}
                  cornerSize={11}
                  className="fs-lin-faction-btn"
                  onClick={() => setSelectedFaction(fac.id)}
                >
                  <div className="fs-lin-faction-btn__inner">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <strong
                        style={{
                          fontSize: '1.04rem',
                          letterSpacing: '0.18em',
                          color: 'var(--fs-silk-light)',
                        }}
                      >
                        {fac.name}
                      </strong>
                      {active ? <Seal text="选" size="xs" variant="cinnabar" /> : null}
                    </div>
                    <span
                      style={{
                        fontSize: '0.77rem',
                        color: 'rgba(var(--fs-silk-rgb), 0.68)',
                        letterSpacing: '0.06em',
                      }}
                    >
                      {t(fac.subtitle)}
                    </span>
                  </div>
                </FretFrame>
              );
            })}
          </div>

          {/* 中部：4 张并列折痕宣纸竖卡 */}
          <div className="fs-lin-cards">
            {view.lineages.map((lin) => {
              const active = selectedLineage === lin.lineageId;
              return (
                <FretFrame
                  key={lin.lineageId}
                  tone="paper"
                  active={active}
                  cornerSize={14}
                  className="fs-lin-paper-card"
                  onClick={() => setSelectedLineage(lin.lineageId)}
                >
                  <div data-material="paper" className="fs-lin-paper-inner">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingBottom: 10,
                        borderBottom: '1px solid rgba(26, 25, 24, 0.2)',
                      }}
                    >
                      <strong
                        style={{
                          fontSize: '1.18rem',
                          letterSpacing: '0.16em',
                          color: 'var(--fs-ink)',
                        }}
                      >
                        {lin.displayName}
                      </strong>
                      {active ? (
                        <Seal text="定" size="xs" variant="cinnabar" seed={lin.lineageId} />
                      ) : null}
                    </div>

                    {/* 四维属性格 */}
                    <div className="fs-lin-stats">
                      <div className="fs-lin-stat">
                        <span className="fs-lin-stat__k">{t('体')}</span>
                        <span className="fs-lin-stat__v">{lin.attributes.physique}</span>
                      </div>
                      <div className="fs-lin-stat">
                        <span className="fs-lin-stat__k">{t('智')}</span>
                        <span className="fs-lin-stat__v">{lin.attributes.intellect}</span>
                      </div>
                      <div className="fs-lin-stat">
                        <span className="fs-lin-stat__k">{t('仙')}</span>
                        <span className="fs-lin-stat__v">{lin.attributes.sorcery}</span>
                      </div>
                      <div className="fs-lin-stat">
                        <span className="fs-lin-stat__k">{t('望')}</span>
                        <span className="fs-lin-stat__v">{lin.attributes.prestige}</span>
                      </div>
                    </div>

                    {/* 身世概述 */}
                    <p className="fs-lin-desc">{t(lin.openingText)}</p>

                    {/* 长处与掣肘 */}
                    <div className="fs-lin-traits">
                      <div>
                        <strong>{t('长处')}：</strong>
                        {t(lin.traitText)}
                      </div>
                      <div style={{ color: 'var(--fs-vermilion)' }}>
                        <strong>{t('掣肘')}：</strong>
                        {t(lin.drawbackText)}
                      </div>
                    </div>

                    {/* 底部「以此开局」回纹按钮 */}
                    <FretFrame
                      as="button"
                      tone={active ? 'accent' : 'paper'}
                      interactive
                      active={active}
                      cornerSize={9}
                      className={`fs-fret-btn ${active ? 'fs-fret-btn--accent' : 'fs-fret-btn--paper'}`}
                      style={{ height: 42, marginTop: 4 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLineage(lin.lineageId);
                        onIntent({
                          type: 'lineage_select',
                          lineageId: lin.lineageId,
                          factionId: selectedFaction,
                        });
                      }}
                    >
                      <span
                        className="fs-fret-btn__inner"
                        style={{ fontSize: '0.88rem', letterSpacing: '0.2em' }}
                      >
                        {t('以此开局')}
                      </span>
                    </FretFrame>
                  </div>
                </FretFrame>
              );
            })}
          </div>

          {/* 底栏：序幕翻阅与直接启局 */}
          <div className="fs-lin-footer">
            <span
              className="fs-mono"
              style={{ fontSize: '0.76rem', color: 'rgba(var(--fs-silk-rgb), 0.56)' }}
            >
              {t('可先翻阅开局序幕卷宗，或直接择卡盖印入局')}
            </span>
            <div style={{ display: 'flex', gap: 12 }}>
              <Button
                variant="small"
                onClick={() => {
                  setVnPage(0);
                  setVnOpen(true);
                }}
              >
                {t('翻阅开局序幕')}
              </Button>
              <FretFrame
                as="button"
                tone="accent"
                interactive
                active
                cornerSize={10}
                className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                style={{ height: 40, minWidth: 168 }}
                onClick={() =>
                  onIntent({
                    type: 'lineage_select',
                    lineageId: selectedLineage,
                    factionId: selectedFaction,
                  })
                }
              >
                <span className="fs-fret-btn__inner">{t('直接盖印入局')}</span>
              </FretFrame>
            </div>
          </div>
        </div>
      ) : currentVn ? (
        /* 开局序幕折痕宣纸翻页卷宗 */
        <div className="fs-stage-center" style={{ paddingTop: 76 }}>
          <PageTransition transitionKey={vnPage} mode="scroll">
            <PaperScrollModal
              width={860}
              maxHeight={720}
              kicker={`${currentVn.meta} · 第 ${vnPage + 1}/${view.openingVnPages.length} 页`}
              title={currentVn.speaker}
              headerRight={
                <Seal
                  text={currentVn.seal}
                  size="sm"
                  variant="cinnabar"
                  seed={`vn-${vnPage}`}
                />
              }
              footer={
                <>
                  <Button
                    variant="small"
                    style={{ color: 'var(--fs-ink)', borderColor: 'rgba(26,25,24,0.38)' }}
                    onClick={() => setVnOpen(false)}
                  >
                    重择家世
                  </Button>
                  {!isLastVn ? (
                    <FretFrame
                      as="button"
                      tone="paper"
                      interactive
                      cornerSize={10}
                      className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--paper"
                      style={{ height: 40, minWidth: 148 }}
                      onClick={() => setVnPage((p) => p + 1)}
                    >
                      <span className="fs-fret-btn__inner">{t('翻阅下页')}</span>
                    </FretFrame>
                  ) : (
                    <FretFrame
                      as="button"
                      tone="accent"
                      interactive
                      active
                      cornerSize={10}
                      className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                      style={{ height: 42, minWidth: 164 }}
                      onClick={() =>
                        onIntent({
                          type: 'lineage_select',
                          lineageId: selectedLineage,
                          factionId: selectedFaction,
                        })
                      }
                    >
                      <span className="fs-fret-btn__inner">{t('盖印入局')}</span>
                    </FretFrame>
                  )}
                </>
              }
            >
              <div className="fs-evt-prose">
                {currentVn.lines.map((line, i) => (
                  <p key={i} className="fs-evt-line">
                    {line}
                  </p>
                ))}
              </div>
            </PaperScrollModal>
          </PageTransition>
        </div>
      ) : null}
    </div>
  );
};
