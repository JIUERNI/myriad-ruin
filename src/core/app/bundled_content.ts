// Web bundled content source helper wrapping src/data for pure TS ContentLoader.

import { gameData } from "../../data";
import type { ContentSource } from "../content/content_source";
import { MemoryContentSource } from "../content/memory_content_source";

export const DEFAULT_MANIFEST_PATH = "res://assets/data/cards/manifest.json";

export function createBundledContentSource(): ContentSource {
  const { manifest, rules, documents } = gameData;
  return new MemoryContentSource({
    "res://assets/data/cards/manifest.json": manifest,
    "res://assets/data/cards/rules.json": rules,
    "res://assets/data/cards/cards/actions.json": documents.actions,
    "res://assets/data/cards/cards/darks.json": documents.darks,
    "res://assets/data/cards/cards/faction_face_up.json": documents.factionFaceUp,
    "res://assets/data/cards/cards/empties.json": documents.empties,
    "res://assets/data/cards/cards/people_placeholders.json": documents.peoplePlaceholders,
    "res://assets/data/cards/cards/people.json": documents.people,
    "res://assets/data/cards/cards/items.json": documents.items,
    "res://assets/data/cards/decks/faction_decks.json": documents.factionDecks,
    "res://assets/data/cards/targets/decks.json": documents.targetDecks,
    "res://assets/data/cards/targets/slots.json": documents.targetSlots,
    "res://assets/data/cards/targets/faction_decks.json": documents.targetFactionDecks,
    "res://assets/data/cards/targets/faction_nodes.json": documents.targetFactionNodes,
    "res://assets/data/cards/effects.json": documents.effects,
    "res://assets/data/cards/events.json": documents.events,
    "res://assets/data/cards/lineages.json": documents.lineages,
    "res://assets/data/cards/faction_relations.json": documents.factionRelations,
    "res://assets/data/cards/endings.json": documents.endings,
    "res://assets/data/cards/ranks.json": documents.ranks,
    "res://assets/data/cards/branches.json": documents.branches,
  });
}
