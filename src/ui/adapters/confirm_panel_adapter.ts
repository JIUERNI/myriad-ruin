import { t } from '../../i18n';
import type { ConfirmPanelViewDTO } from '../screens/types';
import {
  bi,
  translateFactionName,
  translateLocationLabel,
  translatePosition,
} from './shared';

export type ConfirmDraft =
  | {
      kind: 'location';
      locationId: string;
      slotIndex: number;
      slotLabel?: string;
      cardInstanceId: string;
      cardTitle?: string;
    }
  | {
      kind: 'faction';
      factionId: string;
      cardInstanceId: string;
      cardTitle?: string;
      faceUpTitle?: string;
    }
  | {
      kind: 'dark_insert';
      factionId: string;
      position: 'top' | 'middle' | 'bottom';
      cardInstanceId: string;
      cardTitle?: string;
      exposureCost?: number;
    }
  | {
      kind: 'custom';
      title: string;
      kicker: string;
      bodyLines: string[];
      warningNote?: string;
      tone?: 'default' | 'danger';
      confirmLabel?: string;
      cancelLabel?: string;
      sealText?: string;
    };

export function adaptConfirmPanel(draft: ConfirmDraft): ConfirmPanelViewDTO {
  switch (draft.kind) {
    case 'location': {
      const locLabel = translateLocationLabel(draft.locationId);
      const slotLabel = draft.slotLabel ?? `#${draft.slotIndex + 1}`;
      const cardName = draft.cardTitle ?? bi('已选行动牌', 'Action Card');
      return {
        title: bi(
          `落子于「${locLabel} · ${slotLabel}」`,
          `Commit to "${locLabel} · ${slotLabel}"`,
        ),
        kicker: bi(`地点落子 · ${locLabel}`, `Location Commit · ${locLabel}`),
        bodyLines: [
          bi(
            `即将投入行动牌【${cardName}】占据该槽位。`,
            `Commit action card "${cardName}" to this slot.`,
          ),
          bi(
            '提交后将立即消耗对应费用并在本月对应阶段结算。',
            'Costs are paid upon commit and resolved on schedule.',
          ),
        ],
        tone: 'default',
        confirmLabel: t('确认'),
        cancelLabel: t('取消'),
        sealText: '落',
      };
    }
    case 'faction': {
      const factionName = translateFactionName(draft.factionId);
      const cardName = draft.cardTitle ?? bi('已选行动牌', 'Action Card');
      return {
        title: bi(
          `干预【${factionName}】本月明牌`,
          `Intervene in ${factionName}`,
        ),
        kicker: bi(`明牌干预 · ${factionName}`, `Face-Up Intervention · ${factionName}`),
        bodyLines: [
          bi(
            `拟用行动牌【${cardName}】覆盖「${draft.faceUpTitle ?? '当前明牌'}」。`,
            `Override "${draft.faceUpTitle ?? 'Current Face-Up'}" with "${cardName}".`,
          ),
          bi(
            '明牌干预属于高风险举措，一经落印不可撤回。',
            'Face-up intervention is irreversible once sealed.',
          ),
        ],
        warningNote: bi(
          '确认后将触发势力明牌干预结算并影响后续局势。',
          'Confirming locks in the intervention for this month.',
        ),
        tone: 'danger',
        confirmLabel: t('提交'),
        cancelLabel: t('取消'),
        sealText: '印',
      };
    }
    case 'dark_insert': {
      const factionName = translateFactionName(draft.factionId);
      const posLabel = translatePosition(draft.position);
      const cardName = draft.cardTitle ?? bi('已选暗牌', 'Dark Card');
      const exposureCost = draft.exposureCost ?? 2;
      return {
        title: t('暗牌植入 · 二级提交'),
        kicker: bi(`暗牌植入 · ${factionName} · ${posLabel}`, `Dark Insert · ${factionName} · ${posLabel}`),
        bodyLines: [
          bi(
            `即将把暗牌【${cardName}】植入【${factionName}】牌堆【${posLabel}】部位置。`,
            `Insert dark card "${cardName}" into ${factionName} (${posLabel}).`,
          ),
          bi(
            '塞入即计入本月植入上限，等待牌堆翻至该处时引爆。',
            'Consumes monthly dark quota and detonates when drawn.',
          ),
        ],
        warningNote: bi(
          `塞入固定增加暴露 +${exposureCost}；若为「壳」牌，引爆后将永久顶替特殊牌。`,
          `Adds +${exposureCost} Exposure immediately; Shell cards permanently replace special cards on detonation.`,
        ),
        tone: 'danger',
        confirmLabel: t('确认'),
        cancelLabel: t('取消'),
        sealText: '暗',
      };
    }
    case 'custom':
      return {
        title: draft.title,
        kicker: draft.kicker,
        bodyLines: draft.bodyLines,
        warningNote: draft.warningNote,
        tone: draft.tone ?? 'default',
        confirmLabel: draft.confirmLabel ?? t('确认'),
        cancelLabel: draft.cancelLabel ?? t('取消'),
        sealText: draft.sealText ?? '印',
      };
  }
}
