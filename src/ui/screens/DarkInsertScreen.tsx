import React, { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';
import { Button, CardSlotFrame, FretFrame, PaperCard, Seal } from '../components';
import type { DarkInsertViewDTO, ScreenProps } from './types';

/**
 * 7. DarkInsertScreen（暗牌植入）：
 * 古舆罗盘暗底 + 朱红回纹模态 + 竖版暗牌卡框（156×216）+ 焦边暗牌列 + 顶/中/底三深度带
 */
export const DarkInsertScreen: React.FC<ScreenProps<DarkInsertViewDTO>> = ({ view, onIntent }) => {
  const firstAvailablePos =
    view.bands.find((b) => b.available)?.position ?? view.bands[0]?.position ?? 'bottom';
  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    view.darkCards[0]?.instanceId ?? null,
  );
  const [selectedPos, setSelectedPos] = useState<'top' | 'middle' | 'bottom'>(firstAvailablePos);

  useEffect(() => {
    const stillAvailable = view.bands.some((b) => b.position === selectedPos && b.available);
    if (!stillAvailable) {
      setSelectedPos(firstAvailablePos);
    }
  }, [view.bands, selectedPos, firstAvailablePos]);

  const chosenCard = view.darkCards.find((c) => c.instanceId === selectedCardId) ?? null;
  const chosenBandAvailable = view.bands.some((b) => b.position === selectedPos && b.available);

  return (
    <div className="fs-gm-stage">
      <div className="fs-dark-veil" aria-hidden="true" />
      <CompassBackdrop opacity={0.75} />
      <div className="fs-stage-scrim" />

      <div className="fs-stage-center">
        <FretFrame tone="accent" active cornerSize={15} className="fs-di-modal">
          <div className="fs-di-inner">
            {/* 头部 */}
            <div className="fs-fac-section-head" style={{ paddingBottom: 14 }}>
              <div>
                <div className="fs-page-topbar__kicker">
                  第 {view.month} 月（第 {view.minMonth} 月起开放）· 本月额度 {view.insertsUsed}/
                  {view.insertLimit}
                </div>
                <h1 className="fs-page-topbar__title" style={{ marginTop: 4 }}>
                  向【{view.factionName}】植入暗牌
                </h1>
              </div>
              <Seal text="暗" size="sm" variant="cinnabar" seed={`di-${view.factionId}`} />
            </div>

            {/* 上部：左竖版暗牌卡框 + 右焦边暗牌列表 */}
            <div className="fs-di-top">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <span className="fs-fac-section-kicker">暗牌专用卡位</span>
                <CardSlotFrame
                  tone="accent"
                  state={chosenCard ? 'filled' : 'empty'}
                  glyph="暗"
                  title={chosenCard ? chosenCard.title : '请择暗牌'}
                  subtitle="仅接受手牌暗牌"
                  card={
                    chosenCard
                      ? {
                          title: chosenCard.title,
                          badge: chosenCard.badge,
                          description: chosenCard.description,
                          effectText: chosenCard.effectText,
                          surface: 'burned',
                          cardType: 'dark',
                          seed: chosenCard.instanceId,
                        }
                      : null
                  }
                  onWithdraw={chosenCard ? () => setSelectedCardId(null) : undefined}
                  onClick={() => {
                    if (!chosenCard && view.darkCards[0]) {
                      setSelectedCardId(view.darkCards[0].instanceId);
                    }
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="fs-fac-section-kicker">择取待植入暗牌</span>
                <div className="fs-di-cards-tray">
                  {view.darkCards.length > 0 ? (
                    view.darkCards.map((card) => (
                      <PaperCard
                        key={card.instanceId}
                        title={card.title}
                        badge={card.badge}
                        description={card.description}
                        effectText={card.effectText}
                        surface="burned"
                        cardType="dark"
                        faction={card.faction}
                        seed={card.definitionId + card.instanceId}
                        marks={card.marks}
                        visualState={selectedCardId === card.instanceId ? 'selected' : 'default'}
                        onClick={() => setSelectedCardId(card.instanceId)}
                      />
                    ))
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        textAlign: 'center',
                        fontSize: '0.86rem',
                        color: 'rgba(var(--fs-silk-rgb), 0.56)',
                        letterSpacing: '0.1em',
                      }}
                    >
                      当前手牌暂无可植入的暗牌
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 中部：顶/中/底三深度带 */}
            <div>
              <div className="fs-fac-section-kicker" style={{ marginBottom: 10 }}>
                择定塞入深度与污染系数
              </div>
              <div className="fs-band-grid">
                {view.bands.map((band) => {
                  const isSel = selectedPos === band.position;
                  return (
                    <button
                      key={band.position}
                      type="button"
                      disabled={!band.available}
                      className={`fs-band-card${isSel ? ' is-selected' : ''}`}
                      onClick={() => {
                        setSelectedPos(band.position);
                        onIntent({ type: 'dark_slot_select', position: band.position });
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '0.96rem', letterSpacing: '0.12em' }}>
                          {band.label}
                        </strong>
                        <span
                          className="fs-mono"
                          style={{
                            fontSize: '0.78rem',
                            color: isSel ? 'var(--fs-vermilion)' : 'var(--fs-amber)',
                          }}
                        >
                          {band.multiplier}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.76rem', opacity: 0.74, lineHeight: 1.48 }}>
                        {band.available ? band.riskNote : (band.lockReason ?? band.riskNote)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 底部警示与操作 */}
            <div className="fs-di-footer">
              <span style={{ fontSize: '0.8rem', color: 'var(--fs-vermilion)', lineHeight: 1.5 }}>
                无露馅判定，塞入即固定增加暴露 +{view.exposureCost}；「壳」爆开后永久顶替特殊牌。
              </span>
              <div style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
                <Button
                  variant="small"
                  onClick={() => onIntent({ type: 'navigate', page: 'FactionDetail' })}
                >
                  {t('返回势力')}
                </Button>
                <Button
                  variant="danger"
                  disabled={!chosenCard || !chosenBandAvailable}
                  onClick={() => {
                    if (!chosenCard || !chosenBandAvailable) return;
                    onIntent({
                      type: 'request_insert_confirm',
                      factionId: view.factionId,
                      position: selectedPos,
                      cardInstanceId: chosenCard.instanceId,
                    });
                  }}
                >
                  前往落印确认
                </Button>
              </div>
            </div>
          </div>
        </FretFrame>
      </div>
    </div>
  );
};
