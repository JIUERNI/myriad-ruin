/**
 * 音频桥（2026-11-28）：把领域层吐出的动画事件、以及视图里的数值变化，
 * 翻译成《音频需求 v2.0》的编号去播。
 *
 * 为什么单独一个文件：App.tsx 已经很长，音频映射是一张纯表，
 * 放这里谁都能改，不用碰界面代码。
 */

import { useEffect, useRef } from 'react';
import type { AnimationEvent } from './anim_events';
import { playSfx, stopBgm } from '../../platform/audio';

type FactionLike = {
  pollution?: number;
  power?: number;
  collapsed?: boolean;
  level?: number;
};

type ViewsLike = {
  map?: { factions?: Record<string, FactionLike>; exposure?: { total?: number } };
  factions?: Record<string, FactionLike>;
  month?: { erosion?: number; month?: number };
};

/** 崩解曲：按势力分配（对应 MANIFEST 的四首 M8）。 */
const COLLAPSE_TUNE: Record<string, string> = {
  yiti: 'M8a_bankrun',
  jiulv: 'M8b_gatepurge',
  data_sanctum: 'M8c_soultake',
  nantianmen: 'M8d_papercut',
};

/** 侵蚀格数 → 音效（1..5）。 */
const EROSION_SFX = [
  'S23a_erosion_leather',
  'S23b_erosion_crack',
  'S23c_erosion_typo',
  'S23d_erosion_breath',
  'S23e_erosion_silence',
];

function eventsToSfx(ev: AnimationEvent): string[] {
  switch (ev.type) {
    case 'card_drawn':
      return ['S06_draw'];
    case 'card_committed':
      return ['S08_play'];
    case 'dark_inserted':
      return ['S12_stuff'];
    case 'exposure_delta':
      return ev.delta > 0 ? ['S18_exposure'] : [];
    case 'check_resolved':
      return [ev.success ? 'S03_confirm' : 'S09_return'];
    case 'month_advanced':
      // 月结：结算铃 + 牌堆洗回
      return ['S05_month_end', 'S07_shuffle'];
    case 'ending_reached':
      return ['S24_ending_freeze'];
    default:
      return [];
  }
}

export function useAudioBridge(animQueue: AnimationEvent[], views: ViewsLike): void {
  // 事件音效
  useEffect(() => {
    for (const ev of animQueue) {
      for (const id of eventsToSfx(ev)) playSfx(id);
      if (ev.type === 'ending_reached') stopBgm();
    }
  }, [animQueue]);

  // 污染过线 / 势力崩解 / 侵蚀格数：用前后值对比，只在跨过阈值时响
  const prev = useRef<{
    pollution: Record<string, number>;
    collapsed: Record<string, boolean>;
    erosion: number;
    exposure: number;
  }>({ pollution: {}, collapsed: {}, erosion: 0, exposure: 0 });

  useEffect(() => {
    const factions = views.map?.factions ?? views.factions ?? {};
    const exposedNow = typeof views.map?.exposure?.total === 'number' ? views.map.exposure.total : 0;
    for (const [id, f] of Object.entries(factions)) {
      const nowPollution = typeof f.pollution === 'number' ? f.pollution : 0;
      const wasPollution = prev.current.pollution[id] ?? nowPollution;
      if (nowPollution > wasPollution) {
        // 一次跳 ≥10 只可能是暗牌爆开：同时暴露在涨就是「露馅」那版
        if (nowPollution - wasPollution >= 10) {
          const exposureRising = prev.current.exposure > exposedNow;
          playSfx(exposureRising ? 'S15_burst_revealed' : 'S14_burst');
        }
        if (wasPollution < 100 && nowPollution >= 100) playSfx('S17c_pollution100');
        else if (wasPollution < 60 && nowPollution >= 60) playSfx('S17b_pollution60');
        else if (wasPollution < 30 && nowPollution >= 30) playSfx('S17a_pollution30');
      }
      prev.current.pollution[id] = nowPollution;

      const nowCollapsed = f.collapsed === true;
      if (nowCollapsed && prev.current.collapsed[id] !== true) {
        playSfx('S22_collapse');
        const tune = COLLAPSE_TUNE[id];
        if (tune) playSfx(tune);
      }
      prev.current.collapsed[id] = nowCollapsed;

      if (typeof f.level === 'number' && f.level > 0) {
        const prevLevel = prev.current.pollution[`level:${id}`] ?? f.level;
        if (f.level > prevLevel) playSfx('S19_faction_up');
        prev.current.pollution[`level:${id}`] = f.level;
      }
    }

    const erosion = typeof views.month?.erosion === 'number' ? views.month.erosion : 0;
    if (erosion > prev.current.erosion) {
      const idx = Math.min(EROSION_SFX.length, Math.max(1, erosion)) - 1;
      const sfx = EROSION_SFX[idx];
      if (sfx) playSfx(sfx);
    }
    prev.current.erosion = erosion;
    prev.current.exposure = exposedNow;
  }, [views.map, views.factions, views.month]);
}
