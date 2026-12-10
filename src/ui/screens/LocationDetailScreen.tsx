import React, { useMemo, useState } from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';
import {
  Button,
  CardSlotFrame,
  FretFrame,
  HandFan,
  InkMeter,
  Seal,
  type HandCardData,
} from '../components';
import type { LocationDetailViewDTO, ScreenProps } from './types';

/**
 * 5. LocationDetailScreen（地点详情）：
 * 古舆罗盘暗底 + 中央竖版牌位卡框（156×216）+ 右侧调息框 + 底部停泊手牌扇
 */
export const LocationDetailScreen: React.FC<ScreenProps<LocationDetailViewDTO>> = ({
  view,
  onIntent,
}) => {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    view.hand[0]?.instanceId ?? null,
  );
  const [stagedSlot, setStagedSlot] = useState<Record<number, string>>({});
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);

  const handCards = useMemo<HandCardData[]>(
    () =>
      view.hand.map((c) => ({
        id: c.instanceId,
        title: c.title,
        description: c.description,
        effectText: c.effectText,
        badge: c.badge,
        cardType: c.cardType,
        subtype: c.subtype,
        faction: c.faction,
        surface: c.surface,
        seed: c.definitionId + c.instanceId,
        portraitCardId: c.portraitCardId,
        marks: c.marks,
      })),
    [view.hand],
  );

  const [blockedCardHint, setBlockedCardHint] = React.useState(false);

  const stageAndSubmit = (slotIndex: number, cardId: string) => {
    // 唯一入口：地点槽只收行动牌。人物/器物/暗牌一律拦下（点击与拖拽都走这里）
    const picked = view.hand.find((c) => c.instanceId === cardId);
    if (picked && picked.cardType !== 'action') {
      setBlockedCardHint(true);
      window.setTimeout(() => setBlockedCardHint(false), 2600);
      return;
    }
    setStagedSlot((prev) => ({ ...prev, [slotIndex]: cardId }));
    onIntent({
      type: 'request_location_confirm',
      locationId: view.locationId,
      slotIndex,
      cardInstanceId: cardId,
    });
  };

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.85} />

      {/* 极简单行顶栏 */}
      <header className="fs-page-topbar">
        <div className="fs-page-topbar__left">
          <Seal text="地" size="xs" />
          <div>
            <div className="fs-page-topbar__kicker">
              {t('地点详察')} · {t('行动牌')} {t('余量')} {view.actionBudget}
            </div>
            <h1 className="fs-page-topbar__title">{view.label}</h1>
          </div>
        </div>
        <div className="fs-page-topbar__right">
          <span
            style={{
              fontSize: '0.8rem',
              color: 'rgba(var(--fs-silk-rgb), 0.64)',
              letterSpacing: '0.06em',
            }}
          >
            {t(view.subtitle)}
          </span>
          <Button variant="small" onClick={() => onIntent({ type: 'navigate', page: 'GameMap' })}>
            {t('返回舆图')}
          </Button>
        </div>
      </header>

      {/* 主体：左中竖版卡框区 + 右侧暴露与调息框 */}
      <div className="fs-loc-stage-body">
        <FretFrame tone="dark" cornerSize={14} className="fs-loc-slots-panel">
          <div className="fs-loc-slots-inner">
            <div className="fs-fac-section-head">
              <span className="fs-fac-section-title">{t('地点落子牌位')}</span>
              {blockedCardHint ? (
                <span className="fs-loc-blocked">{t('这个槽只收行动牌——人物卡去势力页派驻')}</span>
              ) : null}
              <span className="fs-fac-section-kicker">{t('点击或拖拽底部手牌置入竖版卡框')}</span>
            </div>

            <div className="fs-loc-slots-row">
              {view.slots.map((slot) => {
                const stagedCardId = stagedSlot[slot.slotIndex];
                const stagedCardObj = stagedCardId
                  ? view.hand.find((c) => c.instanceId === stagedCardId)
                  : undefined;
                const occupiedLabel = slot.occupiedBy ?? stagedCardObj?.title;
                const dropKey = `loc-slot:${slot.slotIndex}`;
                const slotState = occupiedLabel
                  ? 'filled'
                  : !slot.available
                    ? 'locked'
                    : 'empty';

                const embeddedCard = stagedCardObj
                  ? {
                      title: stagedCardObj.title,
                      description: stagedCardObj.description,
                      effectText: stagedCardObj.effectText,
                      badge: stagedCardObj.badge,
                      cardType: stagedCardObj.cardType,
                      subtype: stagedCardObj.subtype,
                      faction: stagedCardObj.faction,
                      surface: stagedCardObj.surface,
                      seed: stagedCardObj.definitionId + stagedCardObj.instanceId,
                    }
                  : slot.occupiedBy
                    ? {
                        title: slot.occupiedBy,
                        description: `${slot.label} · ${t('本月已落子')}`,
                        effectText: slot.rewardText,
                        badge: t('已置入'),
                        cardType: 'action' as const,
                        seed: `${slot.targetId}-${slot.occupiedBy}`,
                      }
                    : null;

                return (
                  <div key={slot.targetId} className="fs-loc-slot-col">
                    <CardSlotFrame
                      slotId={slot.available && !occupiedLabel ? dropKey : undefined}
                      state={slotState}
                      dropState={hoveredSlotId === dropKey ? 'valid' : 'none'}
                      glyph={slot.slotIndex === 0 ? '甲' : '乙'}
                      title={slot.label}
                      subtitle={
                        !slot.available
                          ? (slot.lockReason ?? t('尚未开启'))
                          : [
                              slot.checkText ? t('条件：%s', slot.checkText) : '',
                              slot.rewardText ? t('得到：%s', slot.rewardText) : '',
                            ]
                              .filter((s) => s.length > 0)
                              .join('\n')
                      }
                      card={embeddedCard}
                      onWithdraw={
                        stagedCardId && !slot.occupiedBy
                          ? () =>
                              setStagedSlot((prev) => {
                                const next = { ...prev };
                                delete next[slot.slotIndex];
                                return next;
                              })
                          : undefined
                      }
                      onClick={() => {
                        if (!slot.available) return;
                        if (stagedCardId && !slot.occupiedBy) {
                          setStagedSlot((prev) => {
                            const next = { ...prev };
                            delete next[slot.slotIndex];
                            return next;
                          });
                          return;
                        }
                        if (!slot.occupiedBy && selectedCardId) {
                          stageAndSubmit(slot.slotIndex, selectedCardId);
                        }
                      }}
                    />

                    <div className="fs-loc-slot-meta">
                      <div className="fs-loc-slot-timing">{slot.resolutionTiming}</div>
                      {slot.checkText ? (
                        <div className="fs-loc-slot-check">{slot.checkText}</div>
                      ) : null}
                      {slot.rewardText ? (
                        <div className="fs-loc-slot-reward">{slot.rewardText}</div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </FretFrame>

        {/* 右侧：{t('暴露出口与调息')} */}
        <FretFrame tone="dark" cornerSize={14} className="fs-loc-slots-panel">
          <div className="fs-loc-side-inner">
            <div className="fs-fac-section-head">
              <span className="fs-fac-section-title">{t('暴露出口与调息')}</span>
              <span className="fs-fac-section-kicker">{t('静修 · 洗白')}</span>
            </div>

            <InkMeter preset="exposure" value={view.exposure} max={view.exposureMax} />
            <InkMeter preset="reason" value={view.sanity} max={view.sanityMax} />

            <div className="fs-loc-action-row">
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', letterSpacing: '0.08em' }}>
                  {t('静修避锋')}
                </div>
                <div style={{ fontSize: '0.75rem', opacity: 0.68, marginTop: 3 }}>
                  {view.meditationHint}
                </div>
              </div>
              <Button
                variant="small"
                disabled={!view.canMeditate}
                onClick={() => onIntent({ type: 'commit_meditation' })}
              >
                {t('静修')}
              </Button>
            </div>

            <div className="fs-loc-action-row">
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', letterSpacing: '0.08em' }}>
                  {t('疏通洗白（余钱 {n}）').replace('{n}', String(view.money))}
                </div>
                <div style={{ fontSize: '0.75rem', opacity: 0.68, marginTop: 3 }}>
                  {view.whitewashHint}
                </div>
              </div>
              <Button
                variant="paper"
                disabled={!view.canWhitewash}
                onClick={() => onIntent({ type: 'whitewash_exposure' })}
              >
                {t('洗白')}
              </Button>
            </div>
          </div>
        </FretFrame>
      </div>

      {/* 底部低姿态停泊手牌扇（支持点击与弹簧拖拽置入卡框） */}
      <div className="fs-gm-hand-dock">
        <HandFan
          docked
          cards={handCards}
          selectedId={selectedCardId}
          onSelectCard={(id) => setSelectedCardId(id)}
          onHoverSlot={(slotId) => setHoveredSlotId(slotId)}
          onDropOnSlot={(slotId, card) => {
            setHoveredSlotId(null);
            if (slotId.startsWith('loc-slot:')) {
              const idx = Number.parseInt(slotId.slice(9), 10);
              if (Number.isFinite(idx)) stageAndSubmit(idx, card.id);
            }
          }}
        />
      </div>
    </div>
  );
};
