import React from 'react';
import { t } from '../../i18n';
import { CompassBackdrop, Icon } from '../art';
import { Button, FretFrame, PaperScrollModal, Seal } from '../components';
import type { MonthReportViewDTO, ScreenProps } from './types';

/**
 * 10. MonthReportScreen（月报与结局双态）：
 * - 非终局：暗底古舆罗盘 + 居中折痕宣纸 3 栏卷宗（资源账目 | 落子与事件记录 | 势力动向）+ 右上朱红「月结」印
 * - 终局：居中折痕宣纸碑文卷宗（40px 宋体大标题 + 菱形分隔 + 叙事正文 + 朱红「终卷」印）
 */
export const MonthReportScreen: React.FC<ScreenProps<MonthReportViewDTO>> = ({
  view,
  onIntent,
}) => {
  if (view.isEnding && view.ending) {
    return (
      <div className="fs-gm-stage">
        <CompassBackdrop opacity={0.95} />
        <div className="fs-stage-scrim" />

        <div className="fs-stage-center">
          <PaperScrollModal
            width={860}
            maxHeight={812}
            footer={
              <>
                <Seal text="终卷" size="md" variant="cinnabar" seed={view.ending.id} />
                <div style={{ display: 'flex', gap: 12 }}>
                  <FretFrame
                    as="button"
                    tone="accent"
                    interactive
                    active
                    cornerSize={10}
                    className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                    style={{ height: 42, minWidth: 148 }}
                    onClick={() => onIntent({ type: 'new_run' })}
                  >
                    <span className="fs-fret-btn__inner">再开新局</span>
                  </FretFrame>
                  <Button
                    variant="small"
                    style={{ color: 'var(--fs-ink)', borderColor: 'rgba(26,25,24,0.48)' }}
                    onClick={() => onIntent({ type: 'return_to_main_menu' })}
                  >
                    {t('返回主界面')}
                  </Button>
                </div>
              </>
            }
          >
            <div className="fs-ending-wrap">
              <div
                className="fs-mono"
                style={{
                  fontSize: '0.78rem',
                  letterSpacing: '0.22em',
                  color: 'rgba(26, 25, 24, 0.62)',
                }}
              >
                {view.ending.outcomeName} · 第 {view.month} 月终局
              </div>
              <h1 className="fs-ending-title">{view.ending.title}</h1>
              <div className="fs-evt-divider" style={{ width: '56%', margin: '4px 0 8px' }}>
                <Icon name="diamond" width={22} height={10} />
              </div>

              <div className="fs-ending-body">
                {view.ending.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
                {view.ending.epilogue ? (
                  <p className="fs-ending-epilogue">{view.ending.epilogue}</p>
                ) : null}
                </div>
            </div>
          </PaperScrollModal>
        </div>
      </div>
    );
  }

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.85} />
      <div className="fs-stage-scrim" />

      <div className="fs-stage-center">
        <PaperScrollModal
          width={1280}
          maxHeight={820}
          kicker={`第 ${view.month} 月结案 · 证据链 ${view.evidenceCount}`}
          title={`第 ${view.month} 月 · 卷宗月报`}
          headerRight={
            <Seal text="月结" size="md" variant="cinnabar" seed={`report-${view.month}`} />
          }
          footer={
            <>
              <span
                className="fs-mono"
                style={{ fontSize: '0.76rem', color: 'rgba(26, 25, 24, 0.64)' }}
              >
                卷宗已录 · 核对账目与四方动向后可步入下月
              </span>

              <FretFrame
                as="button"
                tone="accent"
                interactive
                active
                cornerSize={10}
                className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                style={{ height: 44, minWidth: 210 }}
                onClick={() => onIntent({ type: 'month_report_continue' })}
              >
                <span className="fs-fret-btn__inner">进入第 {view.month + 1} 月</span>
              </FretFrame>
            </>
          }
        >
          <div className="fs-rep-cols">
            {/* 一栏：资源变化与月结账目 */}
            <section className="fs-rep-col">
              <div className="fs-rep-col__head">
                <span>一 · 资源与账目</span>
                <span className="fs-mono" style={{ fontSize: '0.68rem', opacity: 0.56 }}>
                  账簿
                </span>
              </div>

              <div className="fs-rep-ledger-grid">
                <div className="fs-rep-stat-cell">
                  <span className="fs-rep-stat-cell__k">月初银钱</span>
                  <span className="fs-rep-stat-cell__v">{view.ledger.moneyStart}</span>
                </div>
                <div className="fs-rep-stat-cell">
                  <span className="fs-rep-stat-cell__k">月末结余</span>
                  <span className="fs-rep-stat-cell__v">{view.ledger.moneyEnd}</span>
                </div>
                <div className="fs-rep-stat-cell">
                  <span className="fs-rep-stat-cell__k">当月债息</span>
                  <span className="fs-rep-stat-cell__v is-danger">
                    {view.ledger.interestDue} {t('钱')}
                  </span>
                </div>
                <div className="fs-rep-stat-cell">
                  <span className="fs-rep-stat-cell__k">月末暴露</span>
                  <span
                    className={`fs-rep-stat-cell__v${view.ledger.exposureEnd > 0 ? ' is-danger' : ''}`}
                  >
                    {view.ledger.exposureEnd} / 90
                  </span>
                </div>
              </div>

              {view.resourceDeltas && view.resourceDeltas.length > 0 ? (
                <div className="fs-rep-col__scroll">
                  {view.resourceDeltas.map((rd, idx) => (
                    <div key={`${rd.label}-${idx}`} className="fs-rep-delta-row">
                      <span style={{ fontWeight: 600 }}>{rd.label}</span>
                      <span className="fs-mono" style={{ fontSize: '0.78rem' }}>
                        {rd.before} → {rd.after}{' '}
                        <strong
                          style={{
                            color: rd.danger ? 'var(--fs-vermilion)' : 'var(--fs-ochre)',
                            marginLeft: 4,
                          }}
                        >
                          ({rd.deltaText})
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ flex: 1 }} />
              )}

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingTop: 10,
                  borderTop: '1px solid rgba(26, 25, 24, 0.16)',
                }}
              >
                <Button
                  variant={
                    !view.ledger.canPayInterest || view.ledger.interestPaid ? 'small' : 'danger'
                  }
                  disabled={!view.ledger.canPayInterest || view.ledger.interestPaid}
                  style={
                    !view.ledger.canPayInterest || view.ledger.interestPaid
                      ? {
                          color: 'rgba(26, 25, 24, 0.72)',
                          borderColor: 'rgba(26, 25, 24, 0.36)',
                          background: 'rgba(26, 25, 24, 0.05)',
                          width: '100%',
                        }
                      : { width: '100%' }
                  }
                  onClick={() => onIntent({ type: 'pay_interest' })}
                >
                  {view.ledger.interestPaid
                    ? '已结清当月债息'
                    : `缴纳债息 ${view.ledger.interestDue} ${t('钱')}`}
                </Button>
                <Button
                  variant="small"
                  disabled={!view.ledger.canRetire}
                  style={{
                    color: 'rgba(26, 25, 24, 0.72)',
                    borderColor: 'rgba(26, 25, 24, 0.36)',
                    background: 'rgba(26, 25, 24, 0.05)',
                    width: '100%',
                  }}
                  onClick={() => onIntent({ type: 'retire' })}
                >
                  申请退休（D 线）
                </Button>
              </div>
            </section>

            {/* 二栏：本月落子与事件记录 */}
            <section className="fs-rep-col">
              <div className="fs-rep-col__head">
                <span>二 · 事件记录</span>
                <span className="fs-mono" style={{ fontSize: '0.68rem', opacity: 0.56 }}>
                  卷宗
                </span>
              </div>

              <div className="fs-rep-col__scroll">
                {view.decisions.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 6 }}>
                    {view.decisions.map((d, i) => (
                      <div key={i} className="fs-rep-decision-item">
                        {d}
                      </div>
                    ))}
                  </div>
                ) : null}

                {view.eventLog.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {view.eventLog.map((ev, i) => (
                      <div key={i} className="fs-rep-log-item">
                        <span className={`fs-rep-log-tag${ev.danger ? ' is-danger' : ''}`}>
                          {ev.tag}
                        </span>
                        <span style={{ color: 'rgba(26, 25, 24, 0.88)' }}>{ev.text}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.84rem', opacity: 0.56 }}>本月暂无额外卷宗日志。</div>
                )}
              </div>
            </section>

            {/* 三栏：四方势力动向 */}
            <section className="fs-rep-col">
              <div className="fs-rep-col__head">
                <span>三 · 势力动向</span>
                <span className="fs-mono" style={{ fontSize: '0.68rem', opacity: 0.56 }}>
                  四方
                </span>
              </div>

              <div className="fs-rep-col__scroll">
                {view.factionMoves.map((fm) => (
                  <div key={fm.factionName} className="fs-rep-move-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: '0.92rem', letterSpacing: '0.1em' }}>
                        {fm.factionName}
                      </strong>
                      {fm.alertDelta ? (
                        <span
                          className="fs-mono"
                          style={{
                            fontSize: '0.72rem',
                            padding: '1px 7px',
                            border: '1px solid var(--fs-vermilion)',
                            color: 'var(--fs-vermilion)',
                            background: 'rgba(var(--fs-vermilion-rgb), 0.08)',
                            flexShrink: 0,
                          }}
                        >
                          {fm.alertDelta}
                        </span>
                      ) : null}
                    </div>
                    <div
                      style={{
                        fontSize: '0.83rem',
                        lineHeight: 1.56,
                        color: 'rgba(26, 25, 24, 0.84)',
                      }}
                    >
                      {fm.summary}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </PaperScrollModal>
      </div>
    </div>
  );
};
