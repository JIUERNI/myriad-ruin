// Source: Myriad_Ruin/src/cards/content/content_loader.gd

import { deepClone, isPlainObject } from "../gdcompat";
import type { CardDefinition } from "./card_definition";
import type { ContentCodec } from "./content_codec";
import { ContentDB } from "./content_db";
import type { ContentDocument } from "./content_document";
import { ContentIssue } from "./content_issue";
import { ContentLoadResult } from "./content_load_result";
import type { ContentManifest } from "./content_manifest";
import type { ContentSource, ContentSourceResult } from "./content_source";
import { ContentValidator } from "./content_validator";
import type { EndingDefinition } from "./ending_definition";
import type { FactionDeckDefinition } from "./faction_deck_definition";
import { JsonContentCodec } from "./json_content_codec";
import type { LineageDefinition } from "./lineage_definition";
import { MemoryContentSource } from "./memory_content_source";
import type { PlacementTargetDefinition } from "./placement_target_definition";
import type { RankBranchDefinition } from "./rank_branch_definition";
import type { RankDefinition } from "./rank_definition";
import type { RuleConfig } from "./rule_config";

export class ContentLoader {
  private _source: ContentSource;
  private _codec: ContentCodec;
  private _validator: ContentValidator;

  private _manifest: ContentManifest | null = null;
  private _ruleConfig: RuleConfig | null = null;
  private _cards: CardDefinition[] = [];
  private _targets: PlacementTargetDefinition[] = [];
  private _factionDecks: FactionDeckDefinition[] = [];
  private _lineages: LineageDefinition[] = [];
  private _factionRelations: Record<string, unknown>[] = [];
  private _effects: Record<string, unknown>[] = [];
  private _events: Record<string, unknown>[] = [];
  private _endings: EndingDefinition[] = [];
  private _ranks: RankDefinition[] = [];
  private _branches: RankBranchDefinition[] = [];
  private _seenFiles: Set<string> = new Set();

  constructor(
    source: ContentSource | null = null,
    codec: ContentCodec | null = null,
    validator: ContentValidator | null = null,
  ) {
    this._source = source ?? new MemoryContentSource({});
    this._codec = codec ?? new JsonContentCodec();
    this._validator = validator ?? new ContentValidator();
  }

  loadFromManifest(manifestPath: string): ContentLoadResult {
    this._validator.reset();
    this._resetState();

    const manifestResult = this._source.readManifest(manifestPath);
    if (!this._handleSourceResult(manifestResult)) {
      return this._buildResult();
    }
    const manifestData = manifestResult?.data;
    if (!this._validator.validateManifest(manifestData, manifestPath)) {
      return this._buildResult();
    }
    this._manifest = this._codec.decodeManifest(manifestData as Record<string, unknown>, manifestPath);
    if (this._manifest === null) {
      this._addInvalidDocument(manifestPath, "Manifest could not be decoded.");
      return this._buildResult();
    }

    for (const relativePath of this._manifest.files) {
      const fullPath = this._source.resolvePath(manifestPath, relativePath);
      if (this._seenFiles.has(fullPath)) {
        this._validator.addIssue(
          ContentIssue.create(
            ContentIssue.CODE_DUPLICATE_SECTION,
            ContentIssue.SEVERITY_WARNING,
            fullPath,
            "files",
            "",
            "files",
            `Content file is referenced more than once: '${relativePath}'.`,
          ),
        );
        continue;
      }
      this._seenFiles.add(fullPath);
      this._loadDocument(fullPath);
    }

    this._validator.validateReferences();
    this._validator.validateSections(
      this._ruleConfig !== null,
      this._cards.length,
      this._targets.length,
      this._endings.length,
    );
    return this._buildResult();
  }

  getSourceFormat(): string {
    return this._source.getSourceFormat();
  }

  private _resetState(): void {
    this._manifest = null;
    this._ruleConfig = null;
    this._cards = [];
    this._targets = [];
    this._factionDecks = [];
    this._lineages = [];
    this._factionRelations = [];
    this._effects = [];
    this._events = [];
    this._endings = [];
    this._ranks = [];
    this._branches = [];
    this._seenFiles.clear();
  }

  private _handleSourceResult(result: ContentSourceResult | null): boolean {
    if (result !== null && result.ok) {
      return true;
    }
    if (result !== null && result.issue !== null) {
      this._validator.addIssue(result.issue);
    } else {
      this._addInvalidDocument("", "Content source returned no result.");
    }
    return false;
  }

  private _loadDocument(file: string): void {
    const result = this._source.readDocument(file);
    if (!this._handleSourceResult(result)) {
      return;
    }
    const rawData = result?.data;
    if (!isPlainObject(rawData)) {
      this._addInvalidDocument(file, "Content document root must be an object.");
      return;
    }
    const document = this._codec.decodeDocument(rawData, file);
    if (document === null) {
      this._addInvalidDocument(file, "Content document could not be decoded.");
      return;
    }
    if (!this._validator.validateDocument(document)) {
      return;
    }
    this._dispatchDocument(document);
  }

  private _addInvalidDocument(file: string, message: string): void {
    this._validator.addIssue(
      ContentIssue.create(
        ContentIssue.CODE_INVALID_DOCUMENT,
        ContentIssue.SEVERITY_ERROR,
        file,
        "",
        "",
        "",
        message,
      ),
    );
  }

  private _dispatchDocument(document: ContentDocument): void {
    switch (document.kind) {
      case "cards":
        this._loadCards(document);
        break;
      case "targets":
        this._loadTargets(document);
        break;
      case "rules":
        this._loadRules(document);
        break;
      case "effects":
        this._loadEffects(document);
        break;
      case "triggers":
        this._loadTriggers(document);
        break;
      case "faction_decks":
        this._loadFactionDecks(document);
        break;
      case "lineages":
        this._loadLineages(document);
        break;
      case "faction_relations":
        this._loadFactionRelations(document);
        break;
      case "events":
        this._loadEvents(document);
        break;
      case "endings":
        this._loadEndings(document);
        break;
      case "ranks":
        this._loadRanks(document);
        break;
      case "branches":
        this._loadBranches(document);
        break;
      default:
        this._validator.addIssue(
          ContentIssue.create(
            ContentIssue.CODE_INVALID_DOCUMENT,
            ContentIssue.SEVERITY_WARNING,
            document.sourceFile,
            "kind",
            "",
            "kind",
            `Unsupported content document kind '${document.kind}'; document skipped.`,
          ),
        );
    }
  }

  private _loadCards(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateCardEntry(entry, document.sourceFile, path)) continue;
      const card = this._codec.decodeCard(entry, document.sourceFile, path);
      if (card !== null) this._cards.push(card);
    }
  }

  private _loadTargets(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateTargetEntry(entry, document.sourceFile, path)) continue;
      const target = this._codec.decodeTarget(entry, document.sourceFile, path);
      if (target !== null) this._targets.push(target);
    }
  }

  private _loadRules(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      if (!this._validator.validateRulesEntry(entry, document.sourceFile)) continue;
      const rules = this._codec.decodeRules(entry, document.sourceFile);
      if (rules !== null) this._ruleConfig = rules;
    }
  }

  private _loadEffects(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      if (this._validator.validateEffectEntry(entry, document.sourceFile, document.entryPath(index))) {
        this._effects.push(deepClone(entry));
      }
    }
  }

  private _loadTriggers(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      this._validator.validateTriggerEntry(entry, document.sourceFile, document.entryPath(index));
    }
  }

  private _loadFactionDecks(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateFactionDeckEntry(entry, document.sourceFile, path)) continue;
      const deck = this._codec.decodeFactionDeck(entry, document.sourceFile, path);
      if (deck !== null) this._factionDecks.push(deck);
    }
  }

  private _loadLineages(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateLineageEntry(entry, document.sourceFile, path)) continue;
      const lineage = this._codec.decodeLineage(entry, document.sourceFile);
      if (lineage !== null) this._lineages.push(lineage);
    }
  }

  private _loadRanks(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateRankEntry(entry, document.sourceFile, path)) continue;
      const rank = this._codec.decodeRank(entry, document.sourceFile);
      if (rank !== null) this._ranks.push(rank);
    }
  }

  private _loadBranches(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateBranchEntry(entry, document.sourceFile, path)) continue;
      const branch = this._codec.decodeBranch(entry, document.sourceFile);
      if (branch !== null) this._branches.push(branch);
    }
  }

  private _loadEndings(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateEndingEntry(entry, document.sourceFile, path)) continue;
      const ending = this._codec.decodeEnding(entry, document.sourceFile);
      if (ending !== null) this._endings.push(ending);
    }
  }

  private _loadFactionRelations(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (!this._validator.validateFactionRelationEdge(entry, document.sourceFile, path)) continue;
      this._factionRelations.push(this._codec.decodeFactionRelation(entry));
    }
  }

  private _loadEvents(document: ContentDocument): void {
    for (let index = 0; index < document.entries.length; index++) {
      const entry = document.entries[index]!;
      const path = document.entryPath(index);
      if (this._validator.validateEventEntry(entry, document.sourceFile, path)) {
        this._events.push(this._codec.decodeEvent(entry, document.sourceFile, path));
      }
    }
  }

  private _buildResult(): ContentLoadResult {
    const report = this._validator.getReport();
    const result = new ContentLoadResult();
    result.report = report;
    result.errors = report.errors();
    result.warnings = report.warnings();
    result.revision = this._manifest !== null ? this._manifest.contentRevision : 0;
    result.ok = !report.hasErrors();
    if (this._manifest !== null && this._ruleConfig !== null) {
      result.db = new ContentDB(
        this._cards,
        this._targets,
        this._ruleConfig,
        this._manifest,
        report,
        this._factionDecks,
        this._effects,
        this._lineages,
        this._factionRelations,
        this._events,
        this._endings,
        this._ranks,
        this._branches,
      );
    }
    return result;
  }
}
