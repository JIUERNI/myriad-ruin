import React, { useState } from 'react';
import { t } from '../../i18n';
import { CompassBackdrop, Icon, locationArtUrl } from '../art';
import { FretFrame, Seal } from '../components';
import type { MapFactionSummaryDTO, MapLocationSummaryDTO, UiIntent } from './types';

export interface MapWorldProps {
  month?: number;
  canEndMonth?: boolean;
  locations: MapLocationSummaryDTO[];
  factions: MapFactionSummaryDTO[];
  hoveredDropId?: string | null;
  onIntent: (intent: UiIntent) => void;
}

/** 依地点 ID 映射标志性宋体单字（中英文模式均保持金石篆刻主字） */
const LOCATION_GLYPHS: Record<string, string> = {
  tavern: '酒',
  brothel: '青',
  escort: '镖',
  yamen: '衙',
  study: '书',
  casino: '赌',
  black_market: '市',
  'loc.post': '驿',
  'loc.market': '市',
  'loc.archive': '仓',
  'loc.dock': '渡',
  'loc.bridge': '桥',
  'loc.temple': '庙',
  'loc.kiln': '窑',
};

function resolveLocationGlyph(loc: MapLocationSummaryDTO): string {
  const byId = LOCATION_GLYPHS[loc.locationId];
  if (byId) return byId;
  const trimmed = loc.label.trim();
  const first = Array.from(trimmed)[0];
  return first ?? '地';
}

const SLIP_ANGLES = [-8, 0, 8] as const;

/**
 * MapWorld（「朱批案牍 × 金石篆刻」+ 极淡「古舆罗盘」暗底）：
 * - 中央 4 + 3 疏朗方形地点牌（144×144，以字代图）
 * - 中下方「结束本月」回纹宽按钮（340×56）
 * - 左下角 3 张斜叠竖版势力简牍（义体坊 / 旧律山门 / 数据圣所）
 * - 右下角南天门独立方形牌位 + 朱红阴刻篆印
 */
export const MapWorld: React.FC<MapWorldProps> = ({
  month = 1,
  canEndMonth = true,
  locations,
  factions,
  hoveredDropId,
  onIntent,
}) => {
  const [hoveredSlipId, setHoveredSlipId] = useState<string | null>(null);

  const topRow = locations.slice(0, 4);
  const bottomRow = locations.slice(4, 7);

  const nantianmen = factions.find((f) => f.factionId === 'nantianmen');
  const slipFactions = factions.filter((f) => f.factionId !== 'nantianmen').slice(0, 3);
  const activeSlip = slipFactions.find((f) => f.factionId === hoveredSlipId) ?? null;

  const renderLocationTile = (loc: MapLocationSummaryDTO) => {
    const dropKey = `loc:${loc.locationId}`;
    const isDrop = hoveredDropId === dropKey;
    const glyph = resolveLocationGlyph(loc);
    const totalDots = Math.max(1, Math.min(loc.totalSlots, 4));

    return (
      <FretFrame
        key={loc.locationId}
        as="button"
        tone="dark"
        interactive={loc.unlocked}
        active={isDrop}
        dashed={!loc.unlocked}
        disabled={!loc.unlocked}
        data-drop-slot={loc.unlocked ? dropKey : undefined}
        className="fs-mw-loc-tile"
        onClick={() => onIntent({ type: 'open_location', locationId: loc.locationId })}
      >
        <div className="fs-mw-loc-inner">
          {/* 背后极淡印格十字与圆环 */}
          <svg viewBox="0 0 112 112" className="fs-mw-loc-grid-mark" aria-hidden="true">
            <circle cx="56" cy="50" r="34" fill="none" stroke="currentColor" strokeWidth="1" />
            <line x1="56" y1="10" x2="56" y2="90" stroke="currentColor" strokeWidth="0.8" />
            <line x1="16" y1="50" x2="96" y2="50" stroke="currentColor" strokeWidth="0.8" />
          </svg>

          {/* 悬停/拖拽时左上角朱色小标 */}
          <span className="fs-mw-loc-hover-seal" aria-hidden="true" />

          {/* 这里有活：! 有人在等你 / ? 还有没揭开的槽 */}
          {loc.questMark ? (
            <span
              className={`fs-mw-loc-quest${loc.questMark === '?' ? ' is-hidden-quest' : ''}`}
              aria-label={loc.questMark === '!' ? t('此处有事') : t('此处似乎还有事')}
            >
              {loc.questMark}
            </span>
          ) : null}

          {/* 右上角极简槽位圆点或锁标 */}
          <span className="fs-mw-loc-dots" aria-hidden="true">
            {loc.unlocked ? (
              Array.from({ length: totalDots }, (_, i) => (
                <span
                  key={i}
                  className={`fs-mw-loc-dot${i < loc.occupiedCount ? ' is-filled' : ''}`}
                />
              ))
            ) : (
              <Icon name="lock" size={12} />
            )}
          </span>

          {/* 地点线稿插画（缺图时退回宋体主字） */}
          {locationArtUrl(loc.locationId) ? (
            <img
              className="fs-mw-loc-art"
              src={locationArtUrl(loc.locationId)!}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
          ) : (
            <span className="fs-mw-loc-glyph" aria-hidden="true">
              {glyph}
            </span>
          )}

          {/* 底部居中完整地点名（18px 宋体） */}
          <span className="fs-mw-loc-name">{loc.label}</span>
        </div>
      </FretFrame>
    );
  };

  const ntmDropKey = nantianmen ? `fac:${nantianmen.factionId}` : '';
  const ntmIsDrop = Boolean(nantianmen && hoveredDropId === ntmDropKey);

  return (
    <div className="fs-mapworld">
      {/* 极淡古舆罗盘暗底 */}
      <CompassBackdrop />

      {/* 中央 4 + 3 疏朗方形地点牌 */}
      <div className="fs-mw-constellation" aria-label="城内地点">
        <div className="fs-mw-row">{topRow.map(renderLocationTile)}</div>
        {bottomRow.length > 0 ? (
          <div className="fs-mw-row">{bottomRow.map(renderLocationTile)}</div>
        ) : null}
      </div>

      {/* 中下方：「结束本月」回纹宽按钮 (340×56) */}
      <div className="fs-mw-end-wrap">
        <FretFrame
          as="button"
          tone="dark"
          interactive={canEndMonth}
          disabled={!canEndMonth}
          className="fs-mw-end-btn"
          onClick={() => onIntent({ type: 'end_month' })}
        >
          <span className="fs-mw-end-btn__inner">
            <span>{t('结束第 {n} 月').replace('{n}', String(month))}</span>
          </span>
        </FretFrame>
      </div>

      {/* 左下角：3 张斜叠竖版势力简牍 */}
      <div className="fs-mw-slips-zone" aria-label="三方势力">
        <div className={`fs-mw-slips-tooltip${activeSlip ? ' is-visible' : ''}`}>
          {activeSlip ? (
            activeSlip.unlocked ? (
              <>
                <strong>{activeSlip.name}</strong>
                {' · '}
                {t('势')} {activeSlip.power}
                {' · '}
                {t('警觉')} {activeSlip.alert}
                {' · '}
                {t('污染')} {activeSlip.pollution}
                {activeSlip.faceUpTitle ? ` · ${t('明牌')}「${activeSlip.faceUpTitle}」` : ''}
              </>
            ) : (
              <>
                <strong>{activeSlip.anonymousLabel}</strong> · 尚未建立内线
              </>
            )
          ) : (
            '\u00A0'
          )}
        </div>

        <div className="fs-mw-slips-fan">
          {slipFactions.map((fac, idx) => {
            const dropKey = `fac:${fac.factionId}`;
            const isDrop = hoveredDropId === dropKey;
            const angle = SLIP_ANGLES[idx] ?? 0;
            const isAlertHigh = fac.unlocked && (fac.alert >= 35 || fac.pollution >= 35);

            return (
              <div
                key={fac.factionId}
                className={`fs-mw-slip-wrap${isDrop ? ' is-drop-active' : ''}`}
                style={{
                  transform: `rotate(${angle}deg)`,
                  zIndex: 10 + idx,
                }}
                onMouseEnter={() => {
                  setHoveredSlipId(fac.factionId);
                  if (!fac.unlocked) {
                    onIntent({ type: 'locked_faction_hover', factionId: fac.factionId });
                  }
                }}
                onMouseLeave={() => {
                  if (hoveredSlipId === fac.factionId) setHoveredSlipId(null);
                }}
              >
                <FretFrame
                  as="button"
                  tone="dark"
                  interactive
                  active={isDrop}
                  dashed={!fac.unlocked}
                  cornerSize={10}
                  data-drop-slot={fac.unlocked ? dropKey : undefined}
                  className={`fs-mw-slip${isAlertHigh ? ' is-alert-high' : ''}`}
                  onClick={() => onIntent({ type: 'open_faction', factionId: fac.factionId })}
                >
                  <div className="fs-mw-slip__inner">
                    {fac.unlocked ? (
                      <span
                        className="fs-mw-slip__dot"
                        style={{ opacity: isAlertHigh ? 1 : 0.45 }}
                        aria-hidden="true"
                      />
                    ) : (
                      <Icon name="lock" size={11} />
                    )}
                    <span className="fs-mw-slip__text">
                      {fac.unlocked ? fac.name : fac.anonymousLabel}
                    </span>
                  </div>
                </FretFrame>
              </div>
            );
          })}
        </div>
      </div>

      {/* 右下角：南天门独立方形牌位 + 朱红阴刻篆印 */}
      {nantianmen ? (
        <div className="fs-mw-ntm-zone" aria-label="南天门">
          <FretFrame
            as="button"
            tone="dark"
            interactive
            active={ntmIsDrop}
            dashed={!nantianmen.unlocked}
            data-drop-slot={nantianmen.unlocked ? ntmDropKey : undefined}
            className="fs-mw-ntm-tile"
            onClick={() => onIntent({ type: 'open_faction', factionId: nantianmen.factionId })}
            onMouseEnter={() => {
              if (!nantianmen.unlocked) {
                onIntent({ type: 'locked_faction_hover', factionId: nantianmen.factionId });
              }
            }}
          >
            <div className="fs-mw-loc-inner">
              {/* 极简双柱重门几何水印 */}
              <svg viewBox="0 0 112 112" className="fs-mw-loc-grid-mark" aria-hidden="true">
                <path
                  d="M22 36 Q56 18 90 36 M32 36 V84 M80 36 V84 M32 48 H80"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </svg>
              <span className="fs-mw-loc-hover-seal" aria-hidden="true" />
              <span className="fs-mw-loc-dots" aria-hidden="true">
                {nantianmen.unlocked ? (
                  <span className="fs-mw-loc-dot is-filled" />
                ) : (
                  <Icon name="lock" size={12} />
                )}
              </span>
              <span className="fs-mw-loc-glyph" aria-hidden="true">
                天
              </span>
              <span className="fs-mw-loc-name">
                {nantianmen.unlocked ? nantianmen.name : nantianmen.anonymousLabel}
              </span>
            </div>
          </FretFrame>

          <div className="fs-mw-ntm-seal-col">
            <Seal text="繁生千相" size="lg" variant="cinnabar" seed={`gm-seal-${month}`} />
          </div>
        </div>
      ) : null}
    </div>
  );
};
