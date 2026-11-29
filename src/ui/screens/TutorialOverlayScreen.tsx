import React from 'react';
import { Button, FretFrame, PaperScrollModal, Seal } from '../components';
import { GameMapScreen } from './GameMapScreen';
import { MOCK_MAP_VIEW } from './mockData';
import type { MapViewDTO, ScreenProps, TutorialOverlayViewDTO } from './types';
import { t, td } from '../../i18n';

export interface TutorialOverlayScreenProps extends ScreenProps<TutorialOverlayViewDTO> {
  /** Optional underlying screen preview; defaults to GameMapScreen for standalone inspection */
  backdropMapView?: MapViewDTO;
  /** When true, renders only the pure spotlight & bubble overlay over the host's live page */
  hideBackdrop?: boolean;
}

/**
 * 12. TutorialOverlayScreen（27 步新手教程遮罩）：
 * 4 块半透明黑幕精准围出朱红聚焦洞 + 折痕宣纸引导气泡 + 继续/跳过/重看
 */
export const TutorialOverlayScreen: React.FC<TutorialOverlayScreenProps> = ({
  view,
  onIntent,
  backdropMapView = MOCK_MAP_VIEW,
  hideBackdrop = false,
}) => {
  const { leftPct, topPct, widthPct, heightPct } = view.spotlight;
  const rightPct = leftPct + widthPct;
  const bottomPct = topPct + heightPct;

  const bubbleStyle: React.CSSProperties =
    view.bubblePlacement === 'top'
      ? {
          left: `${Math.min(Math.max(leftPct + widthPct * 0.5 - 12, 2), 64)}%`,
          top: `${Math.max(topPct - 28, 4)}%`,
        }
      : {
          left: `${Math.min(Math.max(leftPct, 2), 64)}%`,
          top: `${Math.min(bottomPct + 3, 66)}%`,
        };

  const overlayContent = (
    <div
      className="fs-tut-layer"
      style={hideBackdrop ? { position: 'fixed' } : undefined}
      role="dialog"
      aria-label={td(view.title)}
    >
      {/* 4 块精准聚光遮罩 */}
      <div className="fs-tut-scrim" style={{ left: 0, top: 0, width: '100%', height: `${topPct}%` }} />
      <div className="fs-tut-scrim" style={{ left: 0, top: `${bottomPct}%`, width: '100%', height: `${100 - bottomPct}%` }} />
      <div className="fs-tut-scrim" style={{ left: 0, top: `${topPct}%`, width: `${leftPct}%`, height: `${heightPct}%` }} />
      <div className="fs-tut-scrim" style={{ left: `${rightPct}%`, top: `${topPct}%`, width: `${100 - rightPct}%`, height: `${heightPct}%` }} />

      {/* 高亮朱红聚焦框 */}
      <div
        className="fs-tut-hole"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
        }}
      />

      {/* 折痕宣纸引导气泡 */}
      <div className="fs-tut-bubble" style={bubbleStyle}>
        <PaperScrollModal
          width={420}
          kicker={td(view.coachLine)}
          title={td(view.title)}
          headerRight={<Seal text="引" size="xs" variant="cinnabar" seed={`tut-${view.stepIndex}`} />}
          footer={
            <>
              <Button
                variant="text"
                style={{ color: 'rgba(26, 25, 24, 0.65)' }}
                onClick={() => onIntent({ type: 'skip_pressed' })}
              >
                {t('跳过指引')}
              </Button>
              <Button
                variant="text"
                onClick={() => onIntent({ type: 'tutorial_dismiss' })}
              >
                {t('不再提示')}
              </Button>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  variant="small"
                  style={{ color: 'var(--fs-ink)', borderColor: 'rgba(26,25,24,0.38)' }}
                  onClick={() => onIntent({ type: 'retry_pressed' })}
                >
                  {t('重看')}
                </Button>
                <FretFrame
                  as="button"
                  tone="accent"
                  interactive={view.canContinue}
                  active={view.canContinue}
                  disabled={!view.canContinue}
                  cornerSize={8}
                  className="fs-fret-btn fs-fret-btn--sm fs-fret-btn--accent"
                  style={{ height: 34, minWidth: 112 }}
                  onClick={() => onIntent({ type: 'continue_pressed' })}
                >
                  <span className="fs-fret-btn__inner" style={{ fontSize: '0.78rem', padding: '0 10px' }}>
                    {t('继续')} ({view.stepIndex}/{view.totalSteps})
                  </span>
                </FretFrame>
              </div>
            </>
          }
        >
          <p style={{ fontSize: '0.86rem', lineHeight: 1.72, color: 'var(--fs-ink)' }}>
            {td(view.detailText)}
          </p>
        </PaperScrollModal>
      </div>
    </div>
  );

  if (hideBackdrop) {
    return overlayContent;
  }

  return (
    <div className="fs-gm-stage">
      <GameMapScreen view={backdropMapView} onIntent={onIntent} />
      {overlayContent}
    </div>
  );
};
