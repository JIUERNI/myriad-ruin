import { gameData } from '../../data';
import { t, td } from '../../i18n';
import type { LineageEntryDTO, LineageSelectViewDTO } from '../screens/types';
import { asRecord, asRecordArray, toNum, toStr, translateFactionName } from './shared';

export interface AdaptLineageSelectInput {
  /** Output from LineageCatalogView.toDictionary() */
  catalog: Record<string, unknown>;
}

const ORIGIN_FACTIONS = ['yiti', 'jiulv', 'data_sanctum'] as const;

const ORIGIN_SUBTITLES: Record<string, string> = {
  yiti: '铜骨机关 · 体魄见长',
  jiulv: '刑名法度 · 智力声望',
  data_sanctum: '秘录星算 · 仙术线索',
};

function buildOpeningVnPages(): LineageSelectViewDTO['openingVnPages'] {
  const vn = gameData.openingVn;
  const pages: LineageSelectViewDTO['openingVnPages'] = [];

  if (vn.prelude.length > 0) {
    pages.push({
      speaker: t('繁生千相'),
      seal: '序',
      meta: 'PRELUDE // 01',
      lines: vn.prelude,
    });
  }
  for (const [lineageId, lines] of Object.entries(vn.lineages)) {
    const lineageDef = gameData.lineagesById.get(lineageId);
    const speaker = lineageDef ? lineageDef.display_name : lineageId;
    pages.push({
      speaker,
      seal: speaker.slice(0, 1) || '卷',
      meta: `LINEAGE // ${lineageId.toUpperCase()}`,
      lines: lines.slice(0, 5),
    });
  }
  if (vn.closing.length > 0) {
    pages.push({
      speaker: '代行人',
      seal: '启',
      meta: 'CLOSING',
      lines: vn.closing,
    });
  }
  return pages;
}

export function adaptLineageSelect(input: AdaptLineageSelectInput): LineageSelectViewDTO {
  const rawEntries = asRecordArray(input.catalog.entries);
  const lineages: LineageEntryDTO[] = rawEntries.map((entry) => {
    const attrs = asRecord(entry.attributes);
    return {
      lineageId: toStr(entry.lineage_id),
      displayName: t(toStr(entry.display_name)),
      attributes: {
        physique: toNum(attrs.physique, 0),
        intellect: toNum(attrs.intelligence, toNum(attrs.intellect, 0)),
        sorcery: toNum(attrs.immortal_art, toNum(attrs.sorcery, 0)),
        prestige: toNum(attrs.reputation, toNum(attrs.prestige, 0)),
      },
      openingText: toStr(entry.opening_text),
      traitText: td(toStr(entry.trait_text)),
      drawbackText: td(toStr(entry.drawback_text)),
    };
  });

  const originFactions = ORIGIN_FACTIONS.map((id) => ({
    id,
    name: translateFactionName(id),
    subtitle: ORIGIN_SUBTITLES[id] ?? '',
  }));

  return {
    originFactions,
    lineages,
    openingVnPages: buildOpeningVnPages(),
  };
}
