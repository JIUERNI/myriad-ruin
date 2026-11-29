// Source: Myriad_Ruin/src/cards/view/card_snapshot.gd

import { deepClone } from "../gdcompat";
import { CardView, type CardViewDictionary } from "./card_view";
import { ExposureView, type ExposureViewDictionary } from "./exposure_view";
import { FactionDeckView, type FactionDeckViewDictionary } from "./faction_deck_view";
import { TargetView, type TargetViewDictionary } from "./target_view";

export interface CardSnapshotDictionary {
  revision: number;
  month: number;
  phase: string;
  content_revision: number;
  hand: CardViewDictionary[];
  targets: TargetViewDictionary[];
  exposure: ExposureViewDictionary;
  action_budget: number;
  erosion: Record<string, unknown>;
  action_draw_count: number;
  action_discard_count: number;
  money: number;
  attributes: Record<string, unknown>;
  clue_count: number;
  false_clue_count: number;
  contact_grants: number;
  rumor_count: number;
  unlocked_factions: Record<string, unknown>;
  resolutions: Record<string, unknown>[];
  faction_decks: FactionDeckViewDictionary[];
}

export class CardSnapshot {
  revision = 0;
  month = 1;
  phase = "";
  contentRevision = 0;
  hand: CardView[] = [];
  targets: TargetView[] = [];
  exposure: ExposureView = new ExposureView();
  actionBudget = 0;
  erosion: Record<string, unknown> = {};
  actionDrawCount = 0;
  actionDiscardCount = 0;
  money = 0;
  attributes: Record<string, unknown> = {};
  clueCount = 0;
  falseClueCount = 0;
  contactGrants = 0;
  rumorCount = 0;
  unlockedFactions: Record<string, unknown> = {};
  resolutions: Record<string, unknown>[] = [];
  factionDecks: FactionDeckView[] = [];

  deepViewCopy(): CardSnapshot {
    const copy = new CardSnapshot();
    copy.revision = this.revision;
    copy.month = this.month;
    copy.phase = this.phase;
    copy.contentRevision = this.contentRevision;
    for (const card of this.hand) {
      copy.hand.push(card.copyView());
    }
    for (const target of this.targets) {
      copy.targets.push(target.copyView());
    }
    copy.exposure = this.exposure ? this.exposure.copyView() : new ExposureView();
    copy.actionBudget = this.actionBudget;
    copy.erosion = deepClone(this.erosion);
    copy.actionDrawCount = this.actionDrawCount;
    copy.actionDiscardCount = this.actionDiscardCount;
    copy.money = this.money;
    copy.attributes = deepClone(this.attributes);
    copy.clueCount = this.clueCount;
    copy.falseClueCount = this.falseClueCount;
    copy.contactGrants = this.contactGrants;
    copy.rumorCount = this.rumorCount;
    copy.unlockedFactions = deepClone(this.unlockedFactions);
    copy.resolutions = deepClone(this.resolutions);
    for (const factionDeck of this.factionDecks) {
      copy.factionDecks.push(factionDeck.copyView());
    }
    return copy;
  }

  toDictionary(): CardSnapshotDictionary {
    return {
      revision: this.revision,
      month: this.month,
      phase: this.phase,
      content_revision: this.contentRevision,
      hand: this.hand.map((card) => card.toDictionary()),
      targets: this.targets.map((target) => target.toDictionary()),
      exposure: this.exposure.toDictionary(),
      action_budget: this.actionBudget,
      erosion: deepClone(this.erosion),
      action_draw_count: this.actionDrawCount,
      action_discard_count: this.actionDiscardCount,
      money: this.money,
      attributes: deepClone(this.attributes),
      clue_count: this.clueCount,
      false_clue_count: this.falseClueCount,
      contact_grants: this.contactGrants,
      rumor_count: this.rumorCount,
      unlocked_factions: deepClone(this.unlockedFactions),
      resolutions: deepClone(this.resolutions),
      faction_decks: this.factionDecks.map((factionDeck) => factionDeck.toDictionary()),
    };
  }
}
