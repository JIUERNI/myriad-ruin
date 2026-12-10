import React, { useState } from 'react';
import { t } from '../../i18n';
import { CompassBackdrop } from '../art';
import {
  Button,
  CardSlotFrame,
  FretFrame,
  InkMeter,
  PaperCard,
  PersonPanel,
  Seal,
} from '../components';
import type { CardDTO, FactionActionSectionDTO, FactionDetailViewDTO, ScreenProps } from './types';

const FACTION_SEAL_CHARS: Record<string, string> = {
  yiti: '义体',
  jiulv: '旧律',
  data_sanctum: '圣所',
  nantianmen: '天门',
};

/**
 * 6. FactionDetailScreen（势力详情）：
 * - 古舆罗盘暗底 + 全站回纹双线框
 * - 右栏顶部常驻醒目朱红「植入暗牌」入口（含额度与不可用原因说明）+ 竖版「明牌干预」牌位卡框
 * - 右栏下部 5 分区二级行动菜单，零溢出锁死 1600×900 舞台
 */
export const FactionDetailScreen: React.FC<ScreenProps<FactionDetailViewDTO>> = ({
  view,
  onIntent,
}) => {
  const [stagedCard, setStagedCard] = useState<CardDTO | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<FactionActionSectionDTO['id']>('rank');
  const [drawer, setDrawer] = useState<null | 'cast' | 'train' | 'sub'>(null);
  const [subCardId, setSubCardId] = useState<string | null>(null);
  /** 宗门大比：青段及以上才可登记 */
  const canTournament = view.rankTierId !== 'white';

  const actionCards = view.hand.filter((c) => c.cardType === 'action');
  const firstActionCard = actionCards[0] ?? null;
  const factionSealText = FACTION_SEAL_CHARS[view.factionId] ?? '势';

  const currentSection =
    view.subMenuSections.find((s) => s.id === activeSubTab) ?? view.subMenuSections[0];

  const canInsertDark = view.canInsertDark ?? view.darkInsertUnlocked;
  const darkInsertReason =
    view.darkInsertReason ??
    (canInsertDark
      ? undefined
      : view.darkInsertsThisMonth >= view.darkInsertLimit
        ? '本月暗牌植入额度已用尽'
        : '尚未解锁暗牌植入（需第 4 月起且手牌持暗牌）');

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.8} />

      {/* 极简单行顶栏 */}
      <header className="fs-page-topbar">
        <div className="fs-page-topbar__left">
          <Seal text={factionSealText} size="xs" variant="cinnabar" seed={view.factionId} />
          <div>
            <div className="fs-page-topbar__kicker">
              {t('势力档案')} · {view.stance} · {view.visionText}
            </div>
            <h1 className="fs-page-topbar__title">
              {view.name} ·{' '}
              <span style={{ fontSize: '0.96rem', color: 'var(--fs-amber)', fontWeight: 500 }}>
                {view.rankName}
              </span>
            </h1>
            {view.blurb ? <div className="fs-fac-blurb">{view.blurb}</div> : null}
          </div>
        </div>
        <div className="fs-page-topbar__right">
          <span className="fs-mono" style={{ fontSize: '0.72rem', color: 'rgba(var(--fs-silk-rgb), 0.66)' }}>
            {view.nonAttackLine ? `${view.nonAttackLine} · ` : ''}
            {t('待爆暗牌：%d').replace('%d', String(view.pendingDarkCount))} · {t('警觉')} {view.alert}
          </span>
          <Button variant="small" onClick={() => onIntent({ type: 'navigate', page: 'GameMap' })}>
            {t('返回舆图')}
          </Button>
        </div>
      </header>

      <div className="fs-fac-guide" role="note">
        {t('先读明牌（它这个月做了什么）→ 再看预告（不管它会怎样）→ 破绽攒满 3 条让它现形；暗牌第 4 月起才能塞。')}
      </div>

      {/* 主双栏布局（锁定 1600×900 内不溢出） */}
      <div className="fs-fac-body">
        {/* 左栏：势力档案、明牌预告、破绽与派驻人事 */}
        <div className="fs-fac-col">
          <FretFrame tone="dark" cornerSize={13} className="fs-fac-box">
            <div className="fs-fac-box__inner">
              <div className="fs-fac-section-head">
                <span className="fs-fac-section-title">{t('势力态势与明牌预告')}</span>
                <span className="fs-fac-section-kicker">{view.stance}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <InkMeter preset="momentum" label={t('势力威势')} value={view.power} max={100} />
                <InkMeter
                  label={`${t('污染')} / ${t('警觉')}`}
                  value={view.pollution}
                  max={100}
                  tone={view.pollution >= 40 ? 'danger' : 'azurite'}
                />
              </div>

              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginTop: 2 }}>
                <PaperCard
                  title={view.faceUpCard.title}
                  badge={view.faceUpCard.badge}
                  description={view.faceUpCard.description}
                  effectText={view.faceUpCard.effectText}
                  cardType="faction_face_up"
                  faction={view.factionId}
                  seed={view.faceUpCard.definitionId}
                  marks={view.faceUpCard.marks}
                />

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div
                    style={{
                      padding: '9px 12px',
                      border: '1px solid rgba(var(--fs-silk-rgb), 0.16)',
                      background: 'rgba(12, 12, 14, 0.72)',
                      fontSize: '0.8rem',
                      lineHeight: 1.54,
                    }}
                  >
                    <div
                      className="fs-mono"
                      style={{ fontSize: '0.68rem', opacity: 0.54, marginBottom: 4 }}
                    >
                      {t('下月预告')}
                    </div>
                    <div>
                      {view.forecastMasked
                        ? '【下月牌堆受遮蔽，维持视野后可窥】'
                        : t(view.forecastText)}
                    </div>
                  </div>

                  {/* 3 格破绽 */}
                  <div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        letterSpacing: '0.12em',
                        color: 'rgba(var(--fs-silk-rgb), 0.62)',
                        marginBottom: 6,
                      }}
                    >
                      {t('势力破绽（3 格）')}
                    </div>
                    <div className="fs-flaw-row">
                      {view.flaws.map((flaw) => (
                        <div
                          key={flaw.label}
                          className={`fs-flaw-cell${flaw.found ? ' is-found' : ''}`}
                        >
                          {flaw.found ? flaw.label : t('未查明')}
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: '0.73rem', opacity: 0.72, marginTop: 6 }}>
                      {view.flawConclusion}
                    </div>
                  </div>

                  {/* 快捷维护按钮 */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Button
                      variant="small"
                      disabled={!view.canMaintainVision}
                      onClick={() =>
                        onIntent({ type: 'maintain_faction_vision', factionId: view.factionId })
                      }
                    >
                      {t('维持视野')}
                    </Button>
                    <Button
                      variant="small"
                      disabled={!view.canSuppressPollution}
                      onClick={() =>
                        onIntent({ type: 'suppress_pollution', factionId: view.factionId })
                      }
                    >
                      {t('压制污染')}
                    </Button>
                  </div>

                  {/* 宗门大比（青段 · 只在旧律山门） */}
                  {view.factionId === 'jiulv' ? (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                      <Button
                        variant="small"
                        disabled={!canTournament}
                        title={canTournament ? undefined : t('需青段以上方可登记大比')}
                        onClick={() => onIntent({ type: 'sect_tournament', action: 'start' })}
                      >
                        {canTournament ? t('登记大比') : t('需青段')}
                      </Button>
                      <Button
                        variant="small"
                        disabled={!canTournament}
                        onClick={() => onIntent({ type: 'sect_tournament', action: 'stage' })}
                      >
                        {t('打一段')}
                      </Button>
                      <Button
                        variant="small"
                        disabled={!canTournament}
                        onClick={() =>
                          onIntent({ type: 'sect_tournament', action: 'bribe', tiers: 1 })
                        }
                      >
                        {t('贿赂判官')}
                      </Button>
                      <Button
                        variant="small"
                        disabled={!canTournament}
                        onClick={() => onIntent({ type: 'sect_tournament', action: 'report' })}
                      >
                        {t('举报对手')}
                      </Button>
                      <Button
                        variant="small"
                        disabled={!canTournament}
                        onClick={() =>
                          onIntent({ type: 'sect_tournament', action: 'dark_override' })
                        }
                      >
                        {t('塞暗牌跳过')}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </FretFrame>

          {/* 派驻与可交互人物列表 */}
          <FretFrame tone="dark" cornerSize={13} className="fs-fac-submenu-wrap">
            <div className="fs-fac-submenu-inner">
              <div className="fs-fac-section-head">
                <span className="fs-fac-section-title">{t('派驻人物')}</span>
                <span className="fs-fac-section-kicker">{t('点击推进人物支线')}</span>
              </div>
              <div className="fs-fac-personnel-scroll">
                <PersonPanel
                  people={view.personnel}
                  onOpen={(personId) =>
                    onIntent({
                      type: 'open_person',
                      factionId: view.factionId,
                      personId,
                    })
                  }
                />
              </div>
            </div>
          </FretFrame>
        </div>

        {/* 右栏：顶部【常驻朱红植入暗牌入口 + 竖版明牌干预卡框】+ 下部 5 分区举措 */}
        <div className="fs-fac-col">
          <div className="fs-fac-right-top">
            {/* 1. 醒目常驻朱红「植入暗牌」入口 */}
            <FretFrame
              tone="accent"
              active={canInsertDark}
              cornerSize={13}
              className="fs-fac-dark-card"
            >
              <div className="fs-fac-dark-card__inner">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Seal text="暗" size="xs" variant="cinnabar" seed={`dark-${view.factionId}`} />
                    <div>
                      <div
                        style={{
                          fontSize: '1.04rem',
                          fontWeight: 700,
                          letterSpacing: '0.18em',
                          color: 'var(--fs-silk-light)',
                        }}
                      >
                        {t('植入暗牌')}
                      </div>
                      <div className="fs-fac-dark-quota">
                        <span>
                          {t('本月额度')} {view.darkInsertsThisMonth}/{view.darkInsertLimit}
                        </span>
                        <span>·</span>
                        <span>{t('待爆暗牌：%d').replace('%d', String(view.pendingDarkCount))}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '0.78rem', lineHeight: 1.56, color: 'rgba(var(--fs-silk-rgb), 0.78)' }}>
                  {t('向【{name}】牌堆暗插污秽或壳牌，择定顶/中/底深度后落印引爆。').replace('{name}', view.name)}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <FretFrame
                    as="button"
                    tone="accent"
                    interactive={canInsertDark}
                    active={canInsertDark}
                    disabled={!canInsertDark}
                    cornerSize={10}
                    className="fs-fret-btn fs-fret-btn--accent"
                    style={{ height: 44 }}
                    onClick={() =>
                      onIntent({ type: 'open_dark_insert', factionId: view.factionId })
                    }
                  >
                    <span className="fs-fret-btn__inner" style={{ fontSize: '0.9rem', letterSpacing: '0.2em' }}>
                      {t('植入暗牌')} ({view.darkInsertsThisMonth}/{view.darkInsertLimit})
                    </span>
                  </FretFrame>

                  {!canInsertDark && darkInsertReason ? (
                    <div className="fs-fac-dark-reason">{darkInsertReason}</div>
                  ) : null}
                </div>
              </div>
            </FretFrame>

            {/* 2. 竖版「明牌干预」卡框（156×216） */}
            <FretFrame tone="dark" cornerSize={12} className="fs-fac-slot-panel">
              <div className="fs-fac-slot-panel__inner">
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, letterSpacing: '0.14em' }}>
                    {t('明牌干预')}
                  </span>
                  <span className="fs-mono" style={{ fontSize: '0.66rem', opacity: 0.55 }}>
                    {t('牌位')}
                  </span>
                </div>

                <CardSlotFrame
                  state={stagedCard ? 'filled' : 'empty'}
                  glyph="干"
                  title={stagedCard ? stagedCard.title : t('置入行动牌')}
                  subtitle={
                    firstActionCard
                      ? `${t('点击置入「')}${firstActionCard.title}」`
                      : t('手牌暂无行动牌')
                  }
                  card={
                    stagedCard
                      ? {
                          title: stagedCard.title,
                          description: stagedCard.description,
                          effectText: stagedCard.effectText,
                          badge: stagedCard.badge,
                          cardType: stagedCard.cardType,
                          subtype: stagedCard.subtype,
                          faction: stagedCard.faction,
                          surface: stagedCard.surface,
                          seed: stagedCard.definitionId + stagedCard.instanceId,
                        }
                      : null
                  }
                  onWithdraw={stagedCard ? () => setStagedCard(null) : undefined}
                  onClick={() => {
                    if (stagedCard) {
                      setStagedCard(null);
                    } else if (firstActionCard) {
                      setStagedCard(firstActionCard);
                    }
                  }}
                />

                <div className="fs-fac-slot-panel__note">
                  {t('用一张行动牌，锁住它这月要做的事（消耗该牌的槽位与钱）')}
                </div>

                <Button
                  variant="paper"
                  disabled={!stagedCard}
                  style={{ width: '100%' }}
                  onClick={() => {
                    if (!stagedCard) return;
                    onIntent({
                      type: 'request_faction_confirm',
                      factionId: view.factionId,
                      cardInstanceId: stagedCard.instanceId,
                    });
                  }}
                >
                  {t('提交明牌干预')}
                </Button>
              </div>
            </FretFrame>
          </div>

          {/* 5 分区二级行动菜单 */}
          <FretFrame tone="dark" cornerSize={13} className="fs-fac-submenu-wrap">
            <div className="fs-fac-submenu-inner">
              <div className="fs-fac-section-head">
                <span className="fs-fac-section-title">{t('势力举措')}</span>
                <span className="fs-fac-section-kicker">{t('五类卷宗举措')}</span>
              </div>

              <div className="fs-submenu-tabs" role="tablist">
                {view.subMenuSections.map((sec) => (
                  <Button
                    key={sec.id}
                    variant="small"
                    active={activeSubTab === sec.id}
                    onClick={() => setActiveSubTab(sec.id)}
                  >
                    {sec.title}
                  </Button>
                ))}
              </div>

              {currentSection ? (
                <div className="fs-submenu-list">
                  {currentSection.actions.map((act) => (
                    <div
                      key={act.id}
                      className={`fs-submenu-card${act.danger ? ' is-danger' : ''}`}
                    >
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'baseline',
                            gap: 6,
                          }}
                        >
                          <strong style={{ fontSize: '0.86rem' }}>{act.label}</strong>
                          {act.costText ? (
                            <span
                              className="fs-mono"
                              style={{
                                fontSize: '0.68rem',
                                color: act.danger ? 'var(--fs-vermilion)' : 'var(--fs-amber)',
                              }}
                            >
                              {act.costText}
                            </span>
                          ) : null}
                        </div>
                        <p style={{ fontSize: '0.74rem', opacity: 0.72, marginTop: 3, lineHeight: 1.44 }}>
                          {act.desc}
                        </p>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.69rem',
                            color: 'var(--fs-vermilion)',
                            opacity: act.enabled ? 0 : 0.9,
                          }}
                        >
                          {act.disabledReason ?? ''}
                        </span>
                        <Button
                          variant={act.danger ? 'danger' : 'small'}
                          disabled={!act.enabled}
                          onClick={() => onIntent(act.intent)}
                        >
                          {t('执行')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </FretFrame>
        </div>

        <div className="fs-fac-extra-actions">
          <ActionNote
            label={t('买养神丹')}
            note={t('5 钱 → 一颗丹进手牌，随时用，回理智')}
            onClick={() => onIntent({ type: 'buy_pill' })}
          />
          <ActionNote
            label={t('用线索换钱')}
            note={t('1 条线索 → 2 钱，缺钱时应急')}
            onClick={() => onIntent({ type: 'spend_clue', mode: 'money' })}
          />
          <ActionNote
            label={t('炼牌成术')}
            note={t('烧掉一张手牌，换一次术法：借命 / 换脸')}
            onClick={() => setDrawer('cast')}
          />
          <ActionNote
            label={t('训练人物')}
            note={t('花行动牌，给已派驻的人加属性')}
            onClick={() => setDrawer('train')}
          />
          <ActionNote
            label={t('人物替身')}
            note={t('让一个人替你挡一次落子，每月一次')}
            onClick={() => setDrawer('sub')}
          />
        </div>

        {drawer ? (
          <div className="fs-fac-drawer" role="dialog" aria-modal="true">
            <div className="fs-fac-drawer__panel">
              <header className="fs-fac-drawer__head">
                <span>
                  {drawer === 'cast' ? '炼牌成术' : drawer === 'train' ? '训练人物' : '人物替身'}
                </span>
                <button type="button" className="fs-fac-drawer__close" onClick={() => setDrawer(null)}>
                  合上
                </button>
              </header>

              {drawer === 'cast' ? (
                <div className="fs-fac-drawer__body">
                  <p className="fs-fac-drawer__hint">选一张手牌，再选修成的术式。</p>
                  {view.hand.map((card) => (
                    <div key={card.instanceId} className="fs-fac-drawer__row">
                      <span>{card.title}</span>
                      <span className="fs-fac-drawer__opts">
                        <Button
                          onClick={() =>
                            onIntent({ type: 'cast_spell', cardInstanceId: card.instanceId, spellId: 'borrow_life' })
                          }
                        >
                          借命
                        </Button>
                        <Button
                          onClick={() =>
                            onIntent({ type: 'cast_spell', cardInstanceId: card.instanceId, spellId: 'face_shift' })
                          }
                        >
                          换脸
                        </Button>
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {drawer === 'sub' ? (
                <div className="fs-fac-drawer__body">
                  <p className="fs-fac-drawer__hint">选一张人物卡，替你顶一次落子。</p>
                  {view.hand
                    .filter((card) => card.cardType === 'person')
                    .map((card) => (
                      <div key={card.instanceId} className="fs-fac-drawer__row">
                        <span>{card.title}</span>
                        <span className="fs-fac-drawer__opts">
                          {[
                            ['yiti', '义体坊'],
                            ['jiulv', '旧律山门'],
                            ['data_sanctum', '数据圣所'],
                            ['nantianmen', '南天门'],
                          ].map(([id, label]) => (
                            <Button
                              key={id}
                              variant={subCardId === card.instanceId ? 'small' : 'text'}
                              onClick={() => {
                                setSubCardId(card.instanceId);
                                onIntent({
                                  type: 'substitute_person',
                                  personInstanceId: card.instanceId,
                                  targetId: `target.faction_personnel.${id}`,
                                });
                              }}
                            >
                              {label}
                            </Button>
                          ))}
                        </span>
                      </div>
                    ))}
                  {view.hand.filter((card) => card.cardType === 'person').length === 0 ? (
                    <p className="fs-fac-drawer__hint">手里没有人物卡。</p>
                  ) : null}
                </div>
              ) : null}

              {drawer === 'train' ? (
                <div className="fs-fac-drawer__body">
                  <p className="fs-fac-drawer__hint">选一张在册人物卡，再选训练项。</p>
                  {view.hand
                    .filter((card) => card.cardType === 'person')
                    .map((card) => (
                      <div key={card.instanceId} className="fs-fac-drawer__row">
                        <span>{card.title}</span>
                        <span className="fs-fac-drawer__opts">
                          {[
                            ['exercise', '练体'],
                            ['read', '读书'],
                            ['meditate', '静坐'],
                            ['socialize', '交游'],
                          ].map(([id, label]) => (
                            <Button
                              key={id}
                              onClick={() =>
                                onIntent({
                                  type: 'train_person',
                                  personInstanceId: card.instanceId,
                                  trainingId: id!,
                                })
                              }
                            >
                              {label}
                            </Button>
                          ))}
                        </span>
                      </div>
                    ))}
                  {view.hand.filter((card) => card.cardType === 'person').length === 0 ? (
                    <p className="fs-fac-drawer__hint">手里没有人物卡。</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** 底部小动作：按钮 + 一句「这是干什么的」 */
const ActionNote: React.FC<{ label: string; note: string; onClick: () => void }> = ({
  label,
  note,
  onClick,
}) => (
  <button type="button" className="fs-fac-actionnote" onClick={onClick}>
    <span className="fs-fac-actionnote__label">{label}</span>
    <span className="fs-fac-actionnote__note">{note}</span>
  </button>
);
