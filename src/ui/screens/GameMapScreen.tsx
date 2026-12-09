import React, { useMemo, useState } from 'react';
import { getLocale, t } from '../../i18n';
import { HandFan, Seal, type HandCardData } from '../components';
import { useRollingNumber } from '../motion';
import { MapWorld } from './MapWorld';

const AMBIENT_ZH = ["雨还没停。", "巷口的灯换了人守。", "有人在数今天死了几个。", "更夫的梆子少敲了一下。", "井水比昨天凉。", "城墙外的脚印比昨天多。", "有人把门闩上了，又打开。", "市场里少了一个摊子。", "风从北边来，带着铁锈味。", "远处有人在哭，很快就停了。", "茶凉了，没人续。", "今天的月亮不太对。"];
const AMBIENT_EN = ["The rain hasn't stopped.", "Someone else is minding the lamp at the alley mouth.", "Someone is counting today's dead.", "The watchman's clapper missed a beat.", "The well water is colder than yesterday.", "More footprints outside the wall than yesterday.", "Someone barred the door, then opened it again.", "One stall fewer in the market.", "The wind comes from the north, and smells of rust.", "Someone is crying in the distance. It stops quickly.", "The tea has gone cold. No one refills it.", "The moon looks wrong tonight."];

function ambientLineFor(month: number): string {
  const zh = getLocale() !== 'en';
  const pool = zh ? AMBIENT_ZH : AMBIENT_EN;
  if (pool.length === 0) return '';
  return pool[Math.abs(month - 1) % pool.length] ?? '';
}

import type { MapViewDTO, ScreenProps } from './types';

const Num: React.FC<{ value: number }> = ({ value }) => {
  const n = useRollingNumber(value);
  return <strong className="fs-num">{n}</strong>;
};

/**
 * 3. GameMapScreen（极简试点版：朱批案牍 × 金石篆刻 × 古舆罗盘暗底）：
 * - 52px 单行极简顶栏（含悬停月目标签与极简暂停键）
 * - 中央 4+3 方形地点牌 + 中下 340×56 结束本月按钮 + 左下三竖简牍 + 右下南天门与朱印
 * - 底部低姿态停泊手牌扇（悬停抬升展平，保持二阶弹簧拖拽落子）
 */
export const GameMapScreen: React.FC<ScreenProps<MapViewDTO>> = ({ view, onIntent }) => {
  const [firstTipOpen, setFirstTipOpen] = React.useState<boolean>(() => {
    try {
      return window.localStorage.getItem('myriad.ruin.firstTip.seen') !== '1';
    } catch {
      return true;
    }
  });

  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    view.hand[0]?.instanceId ?? null,
  );
  const [hoveredDropId, setHoveredDropId] = useState<string | null>(null);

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

  return (
    <div className="fs-gm-stage">
      {/* 52px 单行极简顶栏 */}
      <header className="fs-gm-topbar">
        <div className="fs-gm-topbar__left">
          <Seal text={`第${view.month}`} size="xs" />
          <span className="fs-gm-topbar__month">{t('第 %d 月', view.month)}</span>
          {view.monthlyObjective ? (
            <span className="fs-gm-objective-trigger" role="note" aria-label={view.monthlyObjective}>
              {t('本月笺')}
              <span className="fs-gm-objective-popover">
                <span className="fs-gm-objective-popover__main">{view.monthlyObjective}</span>
                <span className="fs-gm-objective-popover__sub">
                  {t('总目标：升到黑阶 → 攒够 110 分（暗牌 10 / 人物 5 / 道具 5）→ 发动非攻；或带证据申请退休。')}
                </span>
              </span>
            </span>
          ) : null}
          <span className="fs-gm-topbar__pipe" aria-hidden="true" />
        </div>

        <div className="fs-gm-topbar__stats">
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('体魄')}</span>
            <Num value={view.attributes.physique} />
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('智力')}</span>
            <Num value={view.attributes.intellect} />
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('仙术')}</span>
            <Num value={view.attributes.sorcery} />
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('声望')}</span>
            <Num value={view.attributes.prestige} />
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('银钱')}</span>
            <Num value={view.money} />
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span className="fs-gm-topbar__stat">
            <span className="fs-gm-topbar__stat-label">{t('理智')}</span>
            <span className="fs-num">
              <Num value={view.sanity} />/{view.sanityMax}
            </span>
          </span>
          <span className="fs-gm-topbar__diamond" aria-hidden="true">◆</span>
          <span
            className={`fs-gm-topbar__stat${view.exposure > 0 ? ' fs-gm-topbar__stat--danger' : ''}`}
          >
            <span className="fs-gm-topbar__stat-label">{t('暴露')}</span>
            <span className="fs-num">
              <Num value={view.exposure} />/{view.exposureMax}
            </span>
          </span>
        </div>

        <div className="fs-gm-topbar__right">
          <span className="fs-gm-topbar__pipe" aria-hidden="true" />
          <span className="fs-gm-topbar__action-count fs-num">
            {t('行动牌')} {view.actionBudget}
          </span>
          <button
            type="button"
            className="fs-gm-topbar__pause"
            onClick={() => onIntent({ type: 'open_pause' })}
          >
            {t('暂停')}
          </button>
        </div>
      </header>
      <div className="fs-gm-topnotes">
        {view.monthlyObjective ? (
          <div className="fs-gm-objective-line" role="note">
            <span className="fs-gm-objective-line__label">{t('本月目标')}：</span>
            {view.monthlyObjective}
          </div>
        ) : null}
      </div>

      {firstTipOpen ? (
          <div className="fs-gm-firsttip" role="note">
            <span>{t('行动牌 = 本月能做几件事（每月补满）；暗牌 = 存着，最后发动非攻用。')}</span>
            <button
              type="button"
              className="fs-gm-firsttip__btn"
              onClick={() => {
                setFirstTipOpen(false);
                try {
                  window.localStorage.setItem('myriad.ruin.firstTip.seen', '1');
                } catch {
                  /* 隐私模式忽略 */
                }
              }}
            >
              {t('知道了')}
            </button>
          </div>
        ) : null}
      {/* 古舆罗盘 + 4+3 地点牌 + 结束本月 + 左下竖简牍 + 右下南天门与朱印 */}
      <MapWorld
        month={view.month}
        canEndMonth={view.canEndMonth}
        locations={view.locations}
        factions={view.factions}
        hoveredDropId={hoveredDropId}
        onIntent={onIntent}
      />

      <div className="fs-gm-ambient" key={view.month} aria-hidden="true">
        {ambientLineFor(view.month)}
      </div>

      {selectedCardId ? (
        <button
          type="button"
          className="fs-gm-discard"
          onClick={() => onIntent({ type: 'discard_hand_card', cardInstanceId: selectedCardId })}
        >
          {t('弃置所选')}
        </button>
      ) : null}

      {/* 底部低姿态停泊手牌扇（悬停抬升展平） */}
      <div className="fs-gm-hand-dock">
        <HandFan
          docked
          cards={handCards}
          selectedId={selectedCardId}
          onSelectCard={(id) => setSelectedCardId(id)}
          onHoverSlot={(slotId) => setHoveredDropId(slotId)}
          onDropOnSlot={(slotId, card) => {
            setHoveredDropId(null);
            if (slotId.startsWith('loc:')) {
              onIntent({ type: 'open_location', locationId: slotId.slice(4) });
            } else if (slotId.startsWith('fac:')) {
              onIntent({ type: 'open_faction', factionId: slotId.slice(4) });
            }
            setSelectedCardId(card.id);
          }}
        />
      </div>
    </div>
  );
};
