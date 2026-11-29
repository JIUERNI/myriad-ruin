import React, { useState } from 'react';
import { Button, Seal, ToastStack, useToast } from '../components';
import { AnimationDirector, PageTransition, type AnimationEvent } from '../motion';
import {
  ConfirmPanelScreen,
  DarkInsertScreen,
  FactionDetailScreen,
  GameMapScreen,
  LineageSelectScreen,
  LocationDetailScreen,
  MainMenuScreen,
  MOCK_CONFIRM_PANEL,
  MOCK_DARK_INSERT,
  MOCK_ENDING_REPORT,
  MOCK_FACTION_DETAIL,
  MOCK_LINEAGE_SELECT,
  MOCK_LOCATION_DETAIL,
  MOCK_MAIN_MENU,
  MOCK_MAP_VIEW,
  MOCK_MONTH_EVENT,
  MOCK_MONTH_REPORT,
  MOCK_PAUSE_MENU,
  MOCK_TUTORIAL_OVERLAY,
  MonthEventScreen,
  MonthReportScreen,
  PauseMenuScreen,
  TutorialOverlayScreen,
  type UiIntent,
} from '../screens';

import { PREVIEW_SCREENS, type PreviewScreenId } from './screenList';

export interface ScreenPreviewerProps {
  initialScreen?: PreviewScreenId;
  cleanViewport?: boolean;
  onBackToKit: () => void;
}

export const ScreenPreviewer: React.FC<ScreenPreviewerProps> = ({
  initialScreen = 'GameMap',
  cleanViewport = false,
  onBackToKit,
}) => {
  const [active, setActive] = useState<PreviewScreenId>(initialScreen);
  const [hideBar, setHideBar] = useState<boolean>(cleanViewport);
  const [directorQueue, setDirectorQueue] = useState<AnimationEvent[]>([]);
  const { items: toasts, push: pushToast, dismiss: dismissToast } = useToast(2600);

  const fireDirector = (batch: AnimationEvent[]) => {
    setDirectorQueue([...batch]);
  };

  const handleIntent = (intent: UiIntent) => {
    pushToast(`Intent → ${JSON.stringify(intent)}`);
    // Live navigation preview between screens!
    if (intent.type === 'open_location') setActive('LocationDetail');
    else if (intent.type === 'open_faction') setActive('FactionDetail');
    else if (intent.type === 'open_dark_insert') setActive('DarkInsert');
    else if (intent.type === 'request_faction_confirm' || intent.type === 'request_insert_confirm') setActive('ConfirmPanel');
    else if (intent.type === 'end_month') setActive('MonthEvent');
    else if (intent.type === 'open_pause') setActive('PauseMenu');
    else if (intent.type === 'resume_requested' || intent.type === 'cancel_confirm') setActive('GameMap');
    else if (intent.type === 'new_run') setActive('LineageSelect');
    else if (intent.type === 'lineage_select') setActive('GameMap');
    else if (intent.type === 'tutorial_start') setActive('TutorialOverlay');
    else if (intent.type === 'return_to_main_menu') setActive('MainMenu');
    else if (intent.type === 'navigate') {
      const target = PREVIEW_SCREENS.find((s) => s.id === intent.page);
      if (target) setActive(target.id);
    }
  };

  const renderActive = () => {
    switch (active) {
      case 'GameMap':
        return <GameMapScreen view={MOCK_MAP_VIEW} onIntent={handleIntent} />;
      case 'LocationDetail':
        return <LocationDetailScreen view={MOCK_LOCATION_DETAIL} onIntent={handleIntent} />;
      case 'FactionDetail':
        return <FactionDetailScreen view={MOCK_FACTION_DETAIL} onIntent={handleIntent} />;
      case 'DarkInsert':
        return <DarkInsertScreen view={MOCK_DARK_INSERT} onIntent={handleIntent} />;
      case 'MonthEvent':
        return <MonthEventScreen view={MOCK_MONTH_EVENT} onIntent={handleIntent} />;
      case 'MonthReport':
        return <MonthReportScreen view={MOCK_MONTH_REPORT} onIntent={handleIntent} />;
      case 'Ending':
        return <MonthReportScreen view={MOCK_ENDING_REPORT} onIntent={handleIntent} />;
      case 'LineageSelect':
        return <LineageSelectScreen view={MOCK_LINEAGE_SELECT} onIntent={handleIntent} />;
      case 'ConfirmPanel':
        return <ConfirmPanelScreen view={MOCK_CONFIRM_PANEL} onIntent={handleIntent} />;
      case 'MainMenu':
        return <MainMenuScreen view={MOCK_MAIN_MENU} onIntent={handleIntent} />;
      case 'PauseMenu':
        return <PauseMenuScreen view={MOCK_PAUSE_MENU} onIntent={handleIntent} />;
      case 'TutorialOverlay':
        return <TutorialOverlayScreen view={MOCK_TUTORIAL_OVERLAY} onIntent={handleIntent} />;
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--fs-void)' }}>
      {!hideBar ? (
        <header className="fs-sc-topbar">
          <div className="fs-sc-topbar__inner" style={{ maxWidth: 1600, padding: '8px 18px', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Seal text="页" size="xs" />
              <strong style={{ fontSize: '0.88rem', letterSpacing: '0.14em' }}>12 页视觉稿</strong>
              <Button variant="small" onClick={onBackToKit} style={{ height: 28, padding: '0 10px', fontSize: '0.74rem' }}>
                返回元件库
              </Button>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', flex: 1, justifyContent: 'center' }}>
              {PREVIEW_SCREENS.map((sc) => (
                <Button
                  key={sc.id}
                  variant="small"
                  active={active === sc.id}
                  onClick={() => setActive(sc.id)}
                  style={{ height: 28, padding: '0 9px', fontSize: '0.73rem' }}
                >
                  {sc.label}
                </Button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <Button
                variant="danger"
                onClick={() =>
                  fireDirector([
                    { type: 'card_committed', label: '旧官仓 · 案牍暗阁' },
                    { type: 'dark_inserted', factionId: 'jiulv', factionName: '旧律司', position: 'top', cardTitle: '影' },
                    { type: 'exposure_delta', delta: 6, before: 46, after: 52, max: 90 },
                    { type: 'check_resolved', label: '智力潜入检定', attrName: '智力', rate: 70, roll: 42, success: true },
                    { type: 'month_advanced', fromMonth: 5, toMonth: 6, stageLabel: '暗流涌动' },
                  ])
                }
                style={{ height: 28, padding: '0 10px', fontSize: '0.72rem' }}
              >
                演示导演动效链
              </Button>
              <Button variant="small" onClick={() => setHideBar(true)} style={{ height: 28, padding: '0 10px', fontSize: '0.72rem' }}>
                纯视口
              </Button>
            </div>
          </div>
        </header>
      ) : null}

      <PageTransition transitionKey={active} mode="ink">
        {renderActive()}
      </PageTransition>

      <AnimationDirector
        events={directorQueue}
        onDrained={() => {
          setDirectorQueue([]);
          pushToast('导演层动效序列播放完毕');
        }}
      />

      <ToastStack items={toasts} onDismiss={dismissToast} />
    </div>
  );
};
