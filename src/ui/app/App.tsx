import '../styles';
import { FACTION_BGM, PAGE_BGM, playBgm, playSfx, resumeBgmOnFirstGesture } from '../../platform/audio';
import { gameData } from '../../data';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  type ConfirmDraft,
  adaptConfirmPanel,
  adaptDarkInsert,
  adaptFactionDetail,
  adaptLineageSelect,
  adaptCard,
  adaptLocationDetail,
  adaptMainMenu,
  adaptMapView,
  adaptMonthEvent,
  adaptMonthReport,
  adaptPauseMenu,
  adaptPersonDetail,
  adaptTutorialOverlay,
} from '../adapters';
import { StageViewport, ToastStack } from '../components';
import { PageTransition } from '../motion';
import { AnimationDirector } from '../motion/director';
import { useAudioBridge } from './audio_bridge';
import {
  ConfirmPanelScreen,
  DarkInsertScreen,
  FactionDetailScreen,
  GameMapScreen,
  LineageSelectScreen,
  LocationDetailScreen,
  MainMenuScreen,
  OpeningVnScreen,
  SettingsScreen,
  ItemsScreen,
  SaveLoadScreen,
  EndingScreen,
  MonthEventScreen,
  TutorialPrompt,
  MonthReportScreen,
  PauseMenuScreen,
  PersonScreen,
  TutorialOverlayScreen,
} from '../screens';
import { useGameStore } from './store';
import { listSaveSlots } from '../../platform/save';
import { t } from '../../i18n';
import type { SaveSlotRow } from '../screens';

function useLocaleAttr(locale: string): void {
  React.useEffect(() => {
    document.documentElement.dataset.locale = locale;
  }, [locale]);
}

function useMonthTint(month: number): void {
  React.useEffect(() => {
    document.documentElement.dataset.month = String(month);
  }, [month]);
}

export const App: React.FC = () => {
  const router = useGameStore((s) => s.router);
  // 音频：按页面换 BGM（势力页各自一首），月结补一记 S05；首次交互补放
  useEffect(() => {
    const isFaction = router.currentPage === 'FactionDetail';
    const factionTune = isFaction ? (FACTION_BGM[router.selectedFactionId] ?? '') : '';
    const bgm = factionTune || (PAGE_BGM[router.currentPage] ?? '');
    if (bgm) playBgm(bgm);
    if (router.currentPage === 'MonthReport') {
      playSfx('S05_month_end');
    }
     
  }, [router.currentPage, router.selectedFactionId]);

  // 界面音效：悬停 S01（节流）/ 点击 S02（只认按钮与非禁用控件）
  useEffect(() => {
    let lastHover = 0;
    const onOver = (ev: Event): void => {
      const el = ev.target as HTMLElement | null;
      if (!el || !el.closest('button')) return;
      const now = Date.now();
      if (now - lastHover < 80) return;
      lastHover = now;
      playSfx('S01_hover');
    };
    const onClick = (ev: Event): void => {
      const el = ev.target as HTMLElement | null;
      const btn = el?.closest('button');
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      // 返回/取消/关闭 用另一个音，不然所有点击一个声
      const label = (btn.textContent ?? '').trim();
      const isBack = /返回|取消|关闭|退出|Back|Cancel|Close|Exit/i.test(label);
      playSfx(isBack ? 'S04_cancel' : 'S02_click');
    };
    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    resumeBgmOnFirstGesture();
  }, []);

  const views = useGameStore((s) => s.views);
  const locale = useGameStore((s) => s.locale);
  const pushToast = useGameStore((s) => s.pushToast);

  // 拿到人：手牌里出现新的人物卡就提示一次（2026-11-29）
  const seenPersonsRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    const people = (views.hand ?? []).filter((c) => String(c.type ?? '') === 'person');
    for (const person of people) {
      const id = String(person.instance_id ?? '');
      const name = String(person.display_name ?? '人');
      if (id.length > 0 && !seenPersonsRef.current.has(id)) {
        seenPersonsRef.current.add(id);
        pushToast(`有人来了：${name}`);
      }
    }
  }, [views.hand, pushToast]);

  // 拿到器物：提示一次「去哪用」（2026-11-30）
  const seenItemsRef = React.useRef<Set<string>>(new Set());
  const itemHintShownRef = React.useRef(false);
  useEffect(() => {
    const items = (views.hand ?? []).filter((c) => String(c.type ?? '') === 'item');
    for (const item of items) {
      const id = String(item.instance_id ?? '');
      if (id.length > 0 && !seenItemsRef.current.has(id)) {
        seenItemsRef.current.add(id);
        if (!itemHintShownRef.current) {
          itemHintShownRef.current = true;
          pushToast(
            '器物不是消耗品：发动「非攻」时每件计 5 分；能用的在暂停 →「道具」里点使用',
          );
        }
      }
    }
  }, [views.hand, pushToast]);

  const animQueue = useGameStore((s) => s.animQueue);
  useAudioBridge(animQueue, views);
  const toasts = useGameStore((s) => s.toasts);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const musicOn = useGameStore((s) => s.musicOn);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const sfxOn = useGameStore((s) => s.sfxOn);
  const importSaveModalOpen = useGameStore((s) => s.importSaveModalOpen);

  const dispatch = useGameStore((s) => s.dispatch);
  const handleEscape = useGameStore((s) => s.handleEscape);
  const drainAnimEvents = useGameStore((s) => s.drainAnimEvents);
  const setInputLocked = useGameStore((s) => s.setInputLocked);
  const dismissToast = useGameStore((s) => s.dismissToast);
  const importSaveJson = useGameStore((s) => s.importSaveJson);
  const setImportSaveModalOpen = useGameStore((s) => s.setImportSaveModalOpen);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleEscape();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEscape]);

  useEffect(() => {
    if (importSaveModalOpen && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
      setImportSaveModalOpen(false);
    }
  }, [importSaveModalOpen, setImportSaveModalOpen]);

  const currentFactionRaw =
    views.factions[router.selectedFactionId] ?? { unlocked: false };

  const mainMenuDto = useMemo(
    () => adaptMainMenu(),
    // Re-evaluate when locale, save timestamp, or page transitions occur
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, lastSavedAt, router.currentPage],
  );

  const lineageSelectDto = useMemo(
    () => adaptLineageSelect({ catalog: views.lineages }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views.lineages, locale],
  );

  useLocaleAttr(locale);
  useMonthTint(Number(views.map?.month ?? 1));

  const mapDto = useMemo(
    () =>
      adaptMapView({
        map: views.map,
        hand: views.hand,
        rules: views.rules,
        factions: views.factions,
        month: views.month,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, locale],
  );

  const locationDto = useMemo(
    () =>
      adaptLocationDetail({
        location: views.location,
        hand: views.hand,
        map: views.map,
        rules: views.rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, locale],
  );

  const factionDto = useMemo(
    () =>
      adaptFactionDetail({
        faction: currentFactionRaw,
        hand: views.hand,
        map: views.map,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentFactionRaw, views.hand, views.map, locale],
  );

  const openingDto = useMemo(() => {
    const lines =
      router.openingPhase === 'lineage'
        ? (gameData.openingVn.lineages[router.pendingLineageId] ?? [])
        : router.openingPhase === 'closing'
          ? gameData.openingVn.closing
          : gameData.openingVn.prelude;
    const perPage = 4;
    const totalPages = Math.max(1, Math.ceil(lines.length / perPage));
    const page = Math.min(router.openingPage, totalPages - 1);
    return {
      lines: lines.slice(page * perPage, page * perPage + perPage).map((line) => t(line)),
      page,
      totalPages,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.openingPage, router.openingPhase, router.pendingLineageId, locale]);

  const settingsDto = useMemo(
    () => ({
      locale: locale,
      musicVolume,
      sfxVolume,
    }),
    [locale, musicVolume, sfxVolume],
  );

  const itemsDto = useMemo(
    () =>
      views.hand
        .filter((raw) => String(raw.type ?? '') === 'item')
        .map((raw) => {
          const card = adaptCard(raw);
          return {
            instanceId: card.instanceId,
            title: card.title,
            description: card.description,
            effectText: card.effectText ?? '',
            usable:
              (card.effectText ?? '').startsWith('使用：') ||
              (card.effectText ?? '').startsWith('道具界面使用：'),
          };
        }),
    [views.hand],
  );

  const saveLoadDto = useMemo(() => {
    const rows: Array<SaveSlotRow | null> = listSaveSlots().map((s) =>
      s
        ? {
            slot: s.slot,
            savedAt: s.saved_at,
            month: s.month,
            factionName: s.faction_id,
          }
        : null,
    );
    return { slots: rows };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.currentPage, lastSavedAt]);

  const personDto = useMemo(
    () =>
      adaptPersonDetail({
        faction: currentFactionRaw,
        personId: router.selectedPersonId,
        hand: views.hand,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentFactionRaw, router.selectedPersonId, views.hand, locale],
  );

  const darkInsertDto = useMemo(
    () =>
      adaptDarkInsert({
        faction: currentFactionRaw,
        hand: views.hand,
        map: views.map,
        rules: views.rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentFactionRaw, views.hand, views.map, views.rules, locale],
  );

  const confirmDto = useMemo(() => {
    const pending = router.confirmPending;
    if (!pending) {
      return adaptConfirmPanel({
        kind: 'custom',
        title: '确认操作',
        kicker: 'CONFIRM',
        bodyLines: ['请确认是否提交当前操作。'],
      });
    }
    const draft: ConfirmDraft =
      pending.kind === 'faction_intervention'
        ? {
            kind: 'faction',
            factionId: pending.payload.factionId,
            cardInstanceId: pending.payload.cardInstanceId,
          }
        : {
            kind: 'dark_insert',
            factionId: pending.payload.factionId,
            position: pending.payload.position ?? 'middle',
            cardInstanceId: pending.payload.cardInstanceId,
            exposureCost: views.rules.dark_insert_exposure_fixed ?? 2,
          };
    return adaptConfirmPanel(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.confirmPending, views.rules, locale]);

  const monthEventDto = useMemo(
    () => adaptMonthEvent({ month: views.month, map: views.map }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views.month, views.map, locale],
  );

  const monthReportDto = useMemo(
    () =>
      adaptMonthReport({
        month: views.month,
        map: views.map,
        eventLog: views.eventLog,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views.month, views.map, views.eventLog, locale],
  );

  const pauseMenuDto = useMemo(
    () =>
      adaptPauseMenu({
        month: mapDto.month,
        musicOn,
        sfxOn,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapDto.month, musicOn, sfxOn, lastSavedAt, locale],
  );

  const tutorialDto = useMemo(
    () =>
      adaptTutorialOverlay({
        stepIndex: router.tutorialStepIndex,
        page: router.currentPage,
      }),
    [router.tutorialStepIndex, router.currentPage],
  );

  const renderPage = () => {
    switch (router.currentPage) {
      case 'MainMenu':
        return <MainMenuScreen view={mainMenuDto} onIntent={dispatch} />;
      case 'Settings':
        return <SettingsScreen view={settingsDto} onIntent={dispatch} />;
      case 'Items':
        return <ItemsScreen items={itemsDto} onIntent={dispatch} />;
      case 'SaveLoad':
        return <SaveLoadScreen slots={saveLoadDto.slots} onIntent={dispatch} />;
      case 'Opening':
        return <OpeningVnScreen view={openingDto} onIntent={dispatch} />;
      case 'LineageSelect':
        return <LineageSelectScreen view={lineageSelectDto} onIntent={dispatch} />;
      case 'GameMap':
        return (
          <>
            <GameMapScreen view={mapDto} onIntent={dispatch} />
            {router.tutorialPromptOpen ? <TutorialPrompt onIntent={dispatch} /> : null}
          </>
        );
      case 'LocationDetail':
        return (
          <LocationDetailScreen
            key={`${locationDto.locationId}-${views.revision}`}
            view={locationDto}
            onIntent={dispatch}
          />
        );
      case 'FactionDetail':
        return (
          <FactionDetailScreen
            key={factionDto.factionId}
            view={factionDto}
            onIntent={dispatch}
          />
        );
      case 'Person':
        return (
          <PersonScreen
            key={`${personDto.factionId}-${personDto.personId}-${views.revision}`}
            view={personDto}
            onIntent={dispatch}
          />
        );
      case 'DarkInsert':
        return (
          <DarkInsertScreen
            key={`${darkInsertDto.factionId}-${views.revision}`}
            view={darkInsertDto}
            onIntent={dispatch}
          />
        );
      case 'ConfirmPanel':
        return <ConfirmPanelScreen view={confirmDto} onIntent={dispatch} />;
      case 'MonthEvent':
        return (
          <MonthEventScreen
            key={`${monthEventDto.month}-${monthEventDto.eventId}-${monthEventDto.eventIndex}`}
            view={monthEventDto}
            onIntent={dispatch}
          />
        );
      case 'MonthReport':
        if (monthReportDto.isEnding && monthReportDto.ending) {
          return (
            <EndingScreen
              view={{
                month: monthReportDto.month,
                category: monthReportDto.ending.category,
                title: monthReportDto.ending.title,
                outcomeName: monthReportDto.ending.outcomeName,
                body: monthReportDto.ending.body,
              }}
              onIntent={dispatch}
            />
          );
        }
        return <MonthReportScreen view={monthReportDto} onIntent={dispatch} />;
    }
  };

  return (
    <StageViewport>
      <div style={{ width: '100%', height: '100%', background: 'var(--fs-void)', position: 'relative' }}>
        <PageTransition transitionKey={router.currentPage} mode="ink">
          {renderPage()}
        </PageTransition>

        {router.pauseOpen ? (
          <div style={{ position: 'fixed', inset: 0, zIndex: 90 }}>
            <PauseMenuScreen view={pauseMenuDto} onIntent={dispatch} />
          </div>
        ) : null}

        {router.tutorialActive && tutorialDto.visible !== false ? (
          <TutorialOverlayScreen
            view={tutorialDto}
            onIntent={dispatch}
            hideBackdrop
          />
        ) : null}

        {router.tutorialPromptOpen ? null : (
          <AnimationDirector
            events={animQueue}
            onDrained={drainAnimEvents}
            onLockChange={setInputLocked}
          />
        )}

        <ToastStack items={toasts} onDismiss={dismissToast} />

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            void file.text().then((text) => {
              importSaveJson(text);
            });
          }}
        />
      </div>
    </StageViewport>
  );
};
