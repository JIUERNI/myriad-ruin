import React from 'react';
import { CompassBackdrop } from '../art';
import { Button, FretFrame, PaperScrollModal, Seal } from '../components';
import type { ConfirmPanelViewDTO, ScreenProps } from './types';

/**
 * 8. ConfirmPanelScreen（高风险提交模态确认窗）：
 * - danger 态：朱红回纹暗绢模态 + 朱印警示
 * - default 态：折痕宣纸卷宗确认窗
 */
export const ConfirmPanelScreen: React.FC<ScreenProps<ConfirmPanelViewDTO>> = ({
  view,
  onIntent,
}) => {
  const isDanger = view.tone === 'danger';

  return (
    <div className="fs-gm-stage">
      <CompassBackdrop opacity={0.7} />
      <div className="fs-stage-scrim" />

      <div className="fs-stage-center">
        {isDanger ? (
          <FretFrame tone="accent" active cornerSize={14} className="fs-cfm-danger">
            <div className="fs-cfm-danger__inner">
              <div className="fs-fac-section-head" style={{ paddingBottom: 12 }}>
                <div>
                  <div className="fs-page-topbar__kicker">{view.kicker}</div>
                  <h1 className="fs-page-topbar__title" style={{ marginTop: 4 }}>
                    {view.title}
                  </h1>
                </div>
                <Seal text={view.sealText} size="sm" variant="solid" seed={view.title} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {view.bodyLines.map((line, i) => (
                  <p
                    key={i}
                    style={{
                      fontSize: '0.94rem',
                      lineHeight: 1.74,
                      color: 'var(--fs-silk)',
                    }}
                  >
                    {line}
                  </p>
                ))}
                {view.warningNote ? <div className="fs-cfm-warning">{view.warningNote}</div> : null}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 14,
                  borderTop: '1px solid rgba(var(--fs-silk-rgb), 0.14)',
                }}
              >
                <span className="fs-mono" style={{ fontSize: '0.72rem', opacity: 0.56 }}>
                  ESC 可撤回暂存
                </span>
                <div style={{ display: 'flex', gap: 10 }}>
                  <Button variant="small" onClick={() => onIntent({ type: 'cancel_confirm' })}>
                    {view.cancelLabel}
                  </Button>
                  <Button variant="danger" onClick={() => onIntent({ type: 'confirm_submit' })}>
                    {view.confirmLabel}
                  </Button>
                </div>
              </div>
            </div>
          </FretFrame>
        ) : (
          <PaperScrollModal
            width={580}
            kicker={view.kicker}
            title={view.title}
            headerRight={
              <Seal text={view.sealText} size="sm" variant="cinnabar" seed={view.title} />
            }
            footer={
              <>
                <span
                  className="fs-mono"
                  style={{ fontSize: '0.72rem', color: 'rgba(26, 25, 24, 0.56)' }}
                >
                  ESC 可撤回暂存
                </span>
                <div style={{ display: 'flex', gap: 10 }}>
                  <Button
                    variant="small"
                    style={{ color: 'var(--fs-ink)', borderColor: 'rgba(26,25,24,0.4)' }}
                    onClick={() => onIntent({ type: 'cancel_confirm' })}
                  >
                    {view.cancelLabel}
                  </Button>
                  <FretFrame
                    as="button"
                    tone="accent"
                    interactive
                    active
                    cornerSize={9}
                    className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                    style={{ height: 38, minWidth: 124 }}
                    onClick={() => onIntent({ type: 'confirm_submit' })}
                  >
                    <span className="fs-fret-btn__inner">{view.confirmLabel}</span>
                  </FretFrame>
                </div>
              </>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {view.bodyLines.map((line, i) => (
                <p
                  key={i}
                  style={{
                    fontSize: '0.94rem',
                    lineHeight: 1.76,
                    color: 'var(--fs-ink)',
                  }}
                >
                  {line}
                </p>
              ))}
              {view.warningNote ? <div className="fs-cfm-warning">{view.warningNote}</div> : null}
            </div>
          </PaperScrollModal>
        )}
      </div>
    </div>
  );
};
