// Source: Myriad_Ruin/src/cards/rules/vision/flaw_service.gd

import { deepClone, gdSubstr, maxi } from "../../gdcompat";
import type { RunState } from "../../state/run_state";

export interface FlawEntry {
  id: string;
  text: string;
}

export class FlawService {
  static readonly FLAW_TOTAL = 3;
  static readonly MASK_POLLUTION_THRESHOLD = 60;
  static readonly MASK_SUFFIX = "……";
  static readonly MASK_COMPAT_PREFIX = "测试预告";
  static readonly FACTION_ORDER: readonly string[] = [
    "yiti",
    "jiulv",
    "data_sanctum",
    "nantianmen",
  ];

  static readonly FLAWS: Record<string, FlawEntry[]> = {
    yiti: [
      { id: "yiti.parts_interest", text: "零件赊账每旬结息" },
      { id: "yiti.fake_ledger", text: "柜面假账只记进不记出" },
      { id: "yiti.forge_debt", text: "七人还不上被拉去工坊" },
    ],
    jiulv: [
      { id: "jiulv.formation_seven", text: "后山大阵要七人同守" },
      { id: "jiulv.proxy_decree", text: "掌门三年未出关法旨代笔" },
      { id: "jiulv.idle_disciples", text: "新收弟子一半混饭" },
    ],
    data_sanctum: [
      { id: "data_sanctum.listener_vanishes", text: "听者一开口就有人不见" },
      { id: "data_sanctum.courtyards_closed", text: "七个院子现在只开五个" },
      { id: "data_sanctum.queue_tickets", text: "塔底排队领的是号不是钱" },
    ],
    nantianmen: [
      { id: "nantianmen.handwritten_seal", text: "关文手写章歪作废" },
      { id: "nantianmen.registry_only", text: "只认籍不认人" },
      { id: "nantianmen.single_key", text: "底层锁着钥匙在一人身上" },
    ],
  };

  static readonly CONCLUSIONS: Record<string, string> = {
    yiti: "它靠借来的钱活着。你不需要让它亏，只要让它到期还不上。",
    jiulv: "那座阵靠七个人。七个里少一个，它就只是座山。",
    data_sanctum: "它的话是写好的。写的人一旦不在了，神就不说话了。",
    nantianmen: "它靠纸和章。纸一停，这座城就没有明天。",
  };

  private _state: RunState | null;

  constructor(state: RunState | null = null) {
    this._state = state;
  }

  static factionIds(): string[] {
    return [...FlawService.FACTION_ORDER];
  }

  static hasFaction(factionId: string): boolean {
    return factionId in FlawService.FLAWS;
  }

  static flawEntries(factionId: string): FlawEntry[] {
    const raw = FlawService.FLAWS[factionId];
    return raw ? deepClone(raw) : [];
  }

  static allFlawIds(factionId: string): string[] {
    return FlawService.flawEntries(factionId).map((e) => e.id);
  }

  static flawText(factionId: string, flawId: string): string {
    for (const entry of FlawService.flawEntries(factionId)) {
      if (entry.id === flawId) return entry.text;
    }
    return "";
  }

  static flawTexts(factionId: string, flawIds: string[]): string[] {
    const result: string[] = [];
    for (const flawId of flawIds) {
      const text = FlawService.flawText(factionId, flawId);
      if (text.length > 0) result.push(text);
    }
    return result;
  }

  static conclusionFor(factionId: string): string {
    return FlawService.CONCLUSIONS[factionId] ?? "";
  }

  static nextFlawId(factionId: string, collected: string[]): string {
    for (const entry of FlawService.flawEntries(factionId)) {
      if (entry.id.length === 0 || collected.includes(entry.id)) continue;
      return entry.id;
    }
    return "";
  }

  static formatForecast(
    rawForecast: string,
    pollution: number,
    allFlawsCollected: boolean,
  ): string {
    if (rawForecast.length === 0) return rawForecast;
    if (pollution < FlawService.MASK_POLLUTION_THRESHOLD || allFlawsCollected) {
      return rawForecast;
    }
    if (rawForecast.startsWith(FlawService.MASK_COMPAT_PREFIX)) return rawForecast;
    if (rawForecast.endsWith(FlawService.MASK_SUFFIX)) return rawForecast;
    if (rawForecast.length <= 2) return rawForecast;
    const visibleLength = maxi(1, Math.floor(rawForecast.length / 2));
    return gdSubstr(rawForecast, 0, visibleLength) + FlawService.MASK_SUFFIX;
  }

  collect(factionId: string): Record<string, unknown> {
    if (this._state === null || !this._state.vision) {
      return { ok: false, code: "VISION_UNAVAILABLE" };
    }
    if (!FlawService.hasFaction(factionId)) {
      return { ok: false, code: "FLAW_FACTION_UNKNOWN", faction_id: factionId };
    }
    const collected = this._state.vision.flaws(factionId);
    const flawId = FlawService.nextFlawId(factionId, collected);
    if (flawId.length === 0) {
      return {
        ok: false,
        code: "FLAW_ALREADY_COMPLETE",
        faction_id: factionId,
        count: collected.length,
        total: FlawService.FLAW_TOTAL,
      };
    }
    if (!this._state.vision.addFlaw(factionId, flawId)) {
      return {
        ok: false,
        code: "FLAW_ALREADY_COLLECTED",
        faction_id: factionId,
        flaw_id: flawId,
      };
    }
    const count = this._state.vision.flawCount(factionId);
    const text = FlawService.flawText(factionId, flawId);
    const payload: Record<string, unknown> = {
      faction_id: factionId,
      flaw_id: flawId,
      flaw_text: text,
      count,
      total: FlawService.FLAW_TOTAL,
      month: this._state.month,
    };
    this._state.recordEvent("faction_flaw_collected", payload);
    const completed = this._state.vision.hasAllFlaws(factionId);
    let conclusion = "";
    if (completed) {
      conclusion = FlawService.conclusionFor(factionId);
      const completedPayload = deepClone(payload);
      completedPayload.conclusion = conclusion;
      this._state.recordEvent("faction_flaws_completed", completedPayload);
    }
    return {
      ok: true,
      faction_id: factionId,
      flaw_id: flawId,
      flaw_text: text,
      count,
      total: FlawService.FLAW_TOTAL,
      completed,
      conclusion,
    };
  }
}
