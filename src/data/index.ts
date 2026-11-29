import type { ZodTypeAny } from 'zod';

import rawManifest from './raw/cards/manifest.json';
import rawRules from './raw/cards/rules.json';
import rawActions from './raw/cards/cards/actions.json';
import rawDarks from './raw/cards/cards/darks.json';
import rawEmpties from './raw/cards/cards/empties.json';
import rawFactionFaceUp from './raw/cards/cards/faction_face_up.json';
import rawItems from './raw/cards/cards/items.json';
import rawPeople from './raw/cards/cards/people.json';
import rawPeoplePlaceholders from './raw/cards/cards/people_placeholders.json';
import rawFactionDecks from './raw/cards/decks/faction_decks.json';
import rawTargetDecks from './raw/cards/targets/decks.json';
import rawTargetSlots from './raw/cards/targets/slots.json';
import rawTargetFactionDecks from './raw/cards/targets/faction_decks.json';
import rawTargetFactionNodes from './raw/cards/targets/faction_nodes.json';
import rawEffects from './raw/cards/effects.json';
import rawEvents from './raw/cards/events.json';
import rawLineages from './raw/cards/lineages.json';
import rawFactionRelations from './raw/cards/faction_relations.json';
import rawEndings from './raw/cards/endings.json';
import rawRanks from './raw/cards/ranks.json';
import rawBranches from './raw/cards/branches.json';
import rawOpeningVn from './raw/text/opening_vn.json';
import rawFirstRunTutorial from './raw/tutorial/first_run.json';

import { ManifestDocumentSchema, RulesDocumentSchema } from './schemas/rules';
import {
  ActionsDocumentSchema,
  DarksDocumentSchema,
  EmptiesDocumentSchema,
  FactionFaceUpDocumentSchema,
  ItemsDocumentSchema,
  PeopleDocumentSchema,
  PeoplePlaceholdersDocumentSchema,
  type CardDef,
} from './schemas/cards';
import {
  FactionDecksDocumentSchema,
  TargetsDecksDocumentSchema,
  TargetsFactionDecksDocumentSchema,
  TargetsFactionNodesDocumentSchema,
  TargetsSlotsDocumentSchema,
  type FactionDeckDef,
  type TargetDef,
} from './schemas/decks_and_targets';
import {
  BranchesDocumentSchema,
  EffectsDocumentSchema,
  EndingsDocumentSchema,
  EventsDocumentSchema,
  FactionRelationsDocumentSchema,
  LineagesDocumentSchema,
  RanksDocumentSchema,
  type BranchDef,
  type EffectDef,
  type EndingDef,
  type EventDef,
  type LineageDef,
  type RankDef,
} from './schemas/world';
import {
  FirstRunTutorialDocumentSchema,
  OpeningVnDocumentSchema,
} from './schemas/narrative';

export * from './schemas/common';
export * from './schemas/rules';
export * from './schemas/cards';
export * from './schemas/decks_and_targets';
export * from './schemas/world';
export * from './schemas/narrative';

export const DATA_FILE_ENTRIES = {
  'cards/manifest.json': { schema: ManifestDocumentSchema, raw: rawManifest },
  'cards/rules.json': { schema: RulesDocumentSchema, raw: rawRules },
  'cards/cards/actions.json': { schema: ActionsDocumentSchema, raw: rawActions },
  'cards/cards/darks.json': { schema: DarksDocumentSchema, raw: rawDarks },
  'cards/cards/empties.json': { schema: EmptiesDocumentSchema, raw: rawEmpties },
  'cards/cards/faction_face_up.json': { schema: FactionFaceUpDocumentSchema, raw: rawFactionFaceUp },
  'cards/cards/items.json': { schema: ItemsDocumentSchema, raw: rawItems },
  'cards/cards/people.json': { schema: PeopleDocumentSchema, raw: rawPeople },
  'cards/cards/people_placeholders.json': {
    schema: PeoplePlaceholdersDocumentSchema,
    raw: rawPeoplePlaceholders,
  },
  'cards/decks/faction_decks.json': { schema: FactionDecksDocumentSchema, raw: rawFactionDecks },
  'cards/targets/decks.json': { schema: TargetsDecksDocumentSchema, raw: rawTargetDecks },
  'cards/targets/slots.json': { schema: TargetsSlotsDocumentSchema, raw: rawTargetSlots },
  'cards/targets/faction_decks.json': {
    schema: TargetsFactionDecksDocumentSchema,
    raw: rawTargetFactionDecks,
  },
  'cards/targets/faction_nodes.json': {
    schema: TargetsFactionNodesDocumentSchema,
    raw: rawTargetFactionNodes,
  },
  'cards/effects.json': { schema: EffectsDocumentSchema, raw: rawEffects },
  'cards/events.json': { schema: EventsDocumentSchema, raw: rawEvents },
  'cards/lineages.json': { schema: LineagesDocumentSchema, raw: rawLineages },
  'cards/faction_relations.json': {
    schema: FactionRelationsDocumentSchema,
    raw: rawFactionRelations,
  },
  'cards/endings.json': { schema: EndingsDocumentSchema, raw: rawEndings },
  'cards/ranks.json': { schema: RanksDocumentSchema, raw: rawRanks },
  'cards/branches.json': { schema: BranchesDocumentSchema, raw: rawBranches },
  'text/opening_vn.json': { schema: OpeningVnDocumentSchema, raw: rawOpeningVn },
  'tutorial/first_run.json': { schema: FirstRunTutorialDocumentSchema, raw: rawFirstRunTutorial },
} as const satisfies Record<string, { schema: ZodTypeAny; raw: unknown }>;

export type DataFileKey = keyof typeof DATA_FILE_ENTRIES;

function indexById<T extends { id: string }>(items: readonly T[]): ReadonlyMap<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(item.id, item);
  }
  return map;
}

export function buildGameData() {
  const manifest = ManifestDocumentSchema.parse(rawManifest);
  const rules = RulesDocumentSchema.parse(rawRules);
  const actionsDoc = ActionsDocumentSchema.parse(rawActions);
  const darksDoc = DarksDocumentSchema.parse(rawDarks);
  const emptiesDoc = EmptiesDocumentSchema.parse(rawEmpties);
  const factionFaceUpDoc = FactionFaceUpDocumentSchema.parse(rawFactionFaceUp);
  const itemsDoc = ItemsDocumentSchema.parse(rawItems);
  const peopleDoc = PeopleDocumentSchema.parse(rawPeople);
  const peoplePlaceholdersDoc = PeoplePlaceholdersDocumentSchema.parse(rawPeoplePlaceholders);
  const factionDecksDoc = FactionDecksDocumentSchema.parse(rawFactionDecks);
  const targetDecksDoc = TargetsDecksDocumentSchema.parse(rawTargetDecks);
  const targetSlotsDoc = TargetsSlotsDocumentSchema.parse(rawTargetSlots);
  const targetFactionDecksDoc = TargetsFactionDecksDocumentSchema.parse(rawTargetFactionDecks);
  const targetFactionNodesDoc = TargetsFactionNodesDocumentSchema.parse(rawTargetFactionNodes);
  const effectsDoc = EffectsDocumentSchema.parse(rawEffects);
  const eventsDoc = EventsDocumentSchema.parse(rawEvents);
  const lineagesDoc = LineagesDocumentSchema.parse(rawLineages);
  const factionRelationsDoc = FactionRelationsDocumentSchema.parse(rawFactionRelations);
  const endingsDoc = EndingsDocumentSchema.parse(rawEndings);
  const ranksDoc = RanksDocumentSchema.parse(rawRanks);
  const branchesDoc = BranchesDocumentSchema.parse(rawBranches);
  const openingVn = OpeningVnDocumentSchema.parse(rawOpeningVn);
  const firstRunTutorial = FirstRunTutorialDocumentSchema.parse(rawFirstRunTutorial);

  const allCards: readonly CardDef[] = [
    ...actionsDoc.cards,
    ...darksDoc.cards,
    ...emptiesDoc.cards,
    ...factionFaceUpDoc.cards,
    ...itemsDoc.cards,
    ...peopleDoc.cards,
    ...peoplePlaceholdersDoc.cards,
  ];

  const allTargets: readonly TargetDef[] = [
    ...targetDecksDoc.targets,
    ...targetSlotsDoc.targets,
    ...targetFactionDecksDoc.targets,
    ...targetFactionNodesDoc.targets,
  ];

  const factionDecksById = new Map<string, FactionDeckDef>();
  for (const deck of factionDecksDoc.decks) {
    factionDecksById.set(deck.faction_id, deck);
  }

  return {
    manifest,
    rules,
    documents: {
      actions: actionsDoc,
      darks: darksDoc,
      empties: emptiesDoc,
      factionFaceUp: factionFaceUpDoc,
      items: itemsDoc,
      people: peopleDoc,
      peoplePlaceholders: peoplePlaceholdersDoc,
      factionDecks: factionDecksDoc,
      targetDecks: targetDecksDoc,
      targetSlots: targetSlotsDoc,
      targetFactionDecks: targetFactionDecksDoc,
      targetFactionNodes: targetFactionNodesDoc,
      effects: effectsDoc,
      events: eventsDoc,
      lineages: lineagesDoc,
      factionRelations: factionRelationsDoc,
      endings: endingsDoc,
      ranks: ranksDoc,
      branches: branchesDoc,
      openingVn,
      firstRunTutorial,
    },
    cards: allCards,
    targets: allTargets,
    factionDecks: factionDecksDoc.decks,
    effects: effectsDoc.effects,
    events: eventsDoc.events,
    lineages: lineagesDoc.lineages,
    factionRelations: factionRelationsDoc.edges,
    endings: endingsDoc.endings,
    ranks: ranksDoc.ranks,
    branches: branchesDoc.branches,
    openingVn,
    firstRunTutorial,
    cardsById: indexById<CardDef>(allCards),
    targetsById: indexById<TargetDef>(allTargets),
    effectsById: indexById<EffectDef>(effectsDoc.effects),
    eventsById: indexById<EventDef>(eventsDoc.events),
    lineagesById: indexById<LineageDef>(lineagesDoc.lineages),
    endingsById: indexById<EndingDef>(endingsDoc.endings),
    ranksById: indexById<RankDef>(ranksDoc.ranks),
    branchesById: indexById<BranchDef>(branchesDoc.branches),
    factionDecksById: factionDecksById as ReadonlyMap<string, FactionDeckDef>,
  } as const;
}

export type GameData = ReturnType<typeof buildGameData>;

export const gameData: GameData = buildGameData();
