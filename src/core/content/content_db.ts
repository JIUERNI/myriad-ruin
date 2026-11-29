// Source: Myriad_Ruin/src/cards/content/content_db.gd

import { deepClone, isPlainObject } from "../gdcompat";
import { CardDefinition } from "./card_definition";
import { ContentIssue } from "./content_issue";
import type { ContentManifest } from "./content_manifest";
import { ContentValidationReport } from "./content_validation_report";
import { EndingDefinition } from "./ending_definition";
import { FactionDeckDefinition } from "./faction_deck_definition";
import { LineageDefinition } from "./lineage_definition";
import { PlacementTargetDefinition } from "./placement_target_definition";
import { RankBranchDefinition } from "./rank_branch_definition";
import { RankDefinition } from "./rank_definition";
import type { RuleConfig } from "./rule_config";

export class ContentDB {
  private _cards: Map<string, CardDefinition> = new Map();
  private _targets: Map<string, PlacementTargetDefinition> = new Map();
  private _factionDecks: Map<string, FactionDeckDefinition> = new Map();
  private _lineages: Map<string, LineageDefinition> = new Map();
  private _factionAdjacency: Map<string, string[]> = new Map();
  private _effects: Map<string, Record<string, unknown>> = new Map();
  private _events: Map<string, Record<string, unknown>> = new Map();
  private _endings: Map<string, EndingDefinition> = new Map();
  private _endingsByOutcome: Map<string, string> = new Map();
  private _ranks: Map<string, RankDefinition> = new Map();
  private _branches: Map<string, RankBranchDefinition> = new Map();
  private _cardsByType: Map<number, string[]> = new Map();
  private _cardsByTag: Map<string, string[]> = new Map();
  private _ruleConfig: RuleConfig | null = null;
  private _manifest: ContentManifest | null = null;
  private _validationReport: ContentValidationReport | null = null;
  private _loaded = false;

  constructor(
    cards: CardDefinition[] = [],
    targets: PlacementTargetDefinition[] = [],
    ruleConfig: RuleConfig | null = null,
    manifest: ContentManifest | null = null,
    validationReport: ContentValidationReport | null = null,
    factionDecks: FactionDeckDefinition[] = [],
    effects: Record<string, unknown>[] = [],
    lineages: LineageDefinition[] = [],
    factionRelations: Record<string, unknown>[] = [],
    events: Record<string, unknown>[] = [],
    endings: EndingDefinition[] = [],
    ranks: RankDefinition[] = [],
    branches: RankBranchDefinition[] = [],
  ) {
    this._ruleConfig = ruleConfig;
    this._manifest = manifest;
    this._validationReport = validationReport;
    this._loaded = manifest !== null && ruleConfig !== null;

    for (const card of cards) {
      if (!(card instanceof CardDefinition) || card.id.length === 0) continue;
      this._cards.set(card.id, card);
      this._indexCardByType(card);
      this._indexCardByTag(card);
    }

    for (const target of targets) {
      if (!(target instanceof PlacementTargetDefinition) || target.id.length === 0) continue;
      this._targets.set(target.id, target);
    }

    for (const deck of factionDecks) {
      if (!(deck instanceof FactionDeckDefinition) || deck.factionId.length === 0) continue;
      this._factionDecks.set(deck.factionId, deck);
    }

    for (const lineage of lineages) {
      if (!(lineage instanceof LineageDefinition) || lineage.id.length === 0) continue;
      this._lineages.set(lineage.id, lineage);
    }

    for (const rawEffect of effects) {
      if (isPlainObject(rawEffect) && String(rawEffect.id ?? "").length > 0) {
        this._effects.set(String(rawEffect.id), deepClone(rawEffect));
      }
    }

    for (const rawEvent of events) {
      if (isPlainObject(rawEvent) && String(rawEvent.id ?? "").length > 0) {
        this._events.set(String(rawEvent.id), deepClone(rawEvent));
      }
    }

    for (const ending of endings) {
      if (!(ending instanceof EndingDefinition) || ending.id.length === 0) continue;
      this._endings.set(ending.id, ending);
      if (ending.outcomeName.length > 0) {
        this._endingsByOutcome.set(ending.outcomeName, ending.id);
      }
    }

    for (const rank of ranks) {
      if (!(rank instanceof RankDefinition) || rank.factionId.length === 0 || rank.tierId.length === 0) {
        continue;
      }
      this._ranks.set(`${rank.factionId}:${rank.tierId}`, rank);
    }

    for (const branch of branches) {
      if (!(branch instanceof RankBranchDefinition) || branch.id.length === 0) continue;
      this._branches.set(branch.id, branch);
    }

    for (const rawRelation of factionRelations) {
      if (!isPlainObject(rawRelation)) continue;
      const factionA = String(rawRelation.faction_a ?? "");
      const factionB = String(rawRelation.faction_b ?? "");
      if (factionA.length === 0 || factionB.length === 0 || factionA === factionB) continue;
      this._addFactionNeighbor(factionA, factionB);
      this._addFactionNeighbor(factionB, factionA);
    }
  }

  getCard(cardId: string): CardDefinition | null {
    const card = this._cards.get(cardId);
    return card ? card.copyDefinition() : null;
  }

  getCards(): CardDefinition[] {
    return Array.from(this._cards.values());
  }

  getCardsCopy(): CardDefinition[] {
    return this.getCards().map((card) => card.copyDefinition());
  }

  getCardsByType(cardType: number): CardDefinition[] {
    const result: CardDefinition[] = [];
    const ids = this._cardsByType.get(cardType) ?? [];
    for (const cardId of ids) {
      const card = this._cards.get(cardId);
      if (card) result.push(card);
    }
    return result;
  }

  getCardsByTag(tag: string): CardDefinition[] {
    const result: CardDefinition[] = [];
    const ids = this._cardsByTag.get(tag) ?? [];
    for (const cardId of ids) {
      const card = this._cards.get(cardId);
      if (card) result.push(card);
    }
    return result;
  }

  getTarget(targetId: string): PlacementTargetDefinition | null {
    return this._targets.get(targetId) ?? null;
  }

  getTargets(): PlacementTargetDefinition[] {
    return Array.from(this._targets.values());
  }

  getTargetsCopy(): PlacementTargetDefinition[] {
    return this.getTargets().map((target) => target.copyDefinition());
  }

  getRuleConfig(): RuleConfig | null {
    return this._ruleConfig;
  }

  getRuleConfigCopy(): RuleConfig | null {
    return this._ruleConfig ? this._ruleConfig.copyConfig() : null;
  }

  getManifest(): ContentManifest | null {
    return this._manifest;
  }

  getContentRevision(): number {
    if (!this._manifest) return 0;
    return this._manifest.contentRevision;
  }

  getCardCount(): number {
    return this._cards.size;
  }

  getTargetCount(): number {
    return this._targets.size;
  }

  getFactionDeckDefinition(factionId: string): FactionDeckDefinition | null {
    return this._factionDecks.get(factionId) ?? null;
  }

  getLineage(lineageId: string): LineageDefinition | null {
    const lineage = this._lineages.get(lineageId);
    return lineage ? lineage.copyDefinition() : null;
  }

  getLineages(): LineageDefinition[] {
    return Array.from(this._lineages.values()).map((lineage) => lineage.copyDefinition());
  }

  getLineageCount(): number {
    return this._lineages.size;
  }

  getFactionAdjacency(): Record<string, string[]> {
    const copy: Record<string, string[]> = {};
    for (const [factionId, neighbors] of this._factionAdjacency.entries()) {
      copy[factionId] = [...neighbors];
    }
    return copy;
  }

  private _addFactionNeighbor(factionId: string, neighborId: string): void {
    const neighbors = this._factionAdjacency.get(factionId) ?? [];
    if (!neighbors.includes(neighborId)) {
      neighbors.push(neighborId);
    }
    this._factionAdjacency.set(factionId, neighbors);
  }

  getEffect(effectId: string): Record<string, unknown> {
    const effect = this._effects.get(effectId);
    return effect ? deepClone(effect) : {};
  }

  getEnding(endingId: string): EndingDefinition | null {
    const ending = this._endings.get(endingId);
    return ending ? ending.copyDefinition() : null;
  }

  getEndingByOutcome(outcomeName: string): EndingDefinition | null {
    const endingId = this._endingsByOutcome.get(outcomeName) ?? "";
    return endingId.length > 0 ? this.getEnding(endingId) : null;
  }

  getEndings(): EndingDefinition[] {
    return Array.from(this._endings.values()).map((ending) => ending.copyDefinition());
  }

  getEvent(eventId: string): Record<string, unknown> {
    const event = this._events.get(eventId);
    return event ? deepClone(event) : {};
  }

  getRankDefinition(factionId: string, tierId: string): RankDefinition | null {
    const rank = this._ranks.get(`${factionId}:${tierId}`);
    return rank ? rank.copyDefinition() : null;
  }

  getRankDefinitions(): RankDefinition[] {
    return Array.from(this._ranks.values()).map((rank) => rank.copyDefinition());
  }

  getBranchDefinition(branchId: string): RankBranchDefinition | null {
    const branch = this._branches.get(branchId);
    return branch ? branch.copyDefinition() : null;
  }

  getBranchDefinitions(): RankBranchDefinition[] {
    return Array.from(this._branches.values()).map((branch) => branch.copyDefinition());
  }

  getBranchDefinitionsFor(factionId: string, tierId: string): RankBranchDefinition[] {
    return this.getBranchDefinitions().filter(
      (branch) => branch.factionId === factionId && branch.tierId === tierId,
    );
  }

  getEvents(): Record<string, unknown>[] {
    return Array.from(this._events.values()).map((rawEvent) => deepClone(rawEvent));
  }

  getFactionDeckDefinitions(): FactionDeckDefinition[] {
    return Array.from(this._factionDecks.values());
  }

  getFactionDeckDefinitionsCopy(): FactionDeckDefinition[] {
    return this.getFactionDeckDefinitions().map((deck) => deck.copyDefinition());
  }

  validate(): ContentValidationReport {
    if (this._validationReport !== null) {
      return this._validationReport.duplicateReport();
    }
    const report = new ContentValidationReport();
    if (!this._loaded) {
      report.addError(
        ContentIssue.CODE_CONTENT_NOT_LOADED,
        "",
        "",
        "",
        "",
        "ContentDB was not built from a loaded content pack.",
      );
    }
    return report;
  }

  isLoaded(): boolean {
    return this._loaded;
  }

  private _indexCardByType(card: CardDefinition): void {
    const ids = this._cardsByType.get(card.type) ?? [];
    ids.push(card.id);
    this._cardsByType.set(card.type, ids);
  }

  private _indexCardByTag(card: CardDefinition): void {
    for (const tag of card.tags) {
      const ids = this._cardsByTag.get(tag) ?? [];
      ids.push(card.id);
      this._cardsByTag.set(tag, ids);
    }
  }
}
