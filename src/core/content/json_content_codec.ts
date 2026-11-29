// Source: Myriad_Ruin/src/cards/content/json/json_content_codec.gd

import { deepClone, isPlainObject, toFloat, toInt } from "../gdcompat";
import { CardType, ResolutionTiming, TargetKind } from "./card_context_enum";
import { CardDefinition } from "./card_definition";
import { ContentCodec } from "./content_codec";
import { ContentDocument } from "./content_document";
import { ContentManifest } from "./content_manifest";
import { ContentUtils } from "./content_utils";
import { EndingDefinition } from "./ending_definition";
import { FactionDeckDefinition } from "./faction_deck_definition";
import { LineageDefinition } from "./lineage_definition";
import { PlacementTargetDefinition } from "./placement_target_definition";
import { RankBranchDefinition } from "./rank_branch_definition";
import { RankDefinition } from "./rank_definition";
import { RuleConfig } from "./rule_config";

export class JsonContentCodec extends ContentCodec {
  override decodeManifest(data: Record<string, unknown>, sourcePath: string): ContentManifest {
    const manifest = new ContentManifest();
    manifest.packId = String(data.pack_id ?? "");
    manifest.contentRevision = ContentUtils.toInt(data.content_revision ?? 0, 0);
    manifest.defaultLocale = String(data.default_locale ?? "");
    manifest.files = ContentUtils.toStringArray(data.files ?? []);
    manifest.sourcePath = sourcePath;
    return manifest;
  }

  override decodeCard(
    data: Record<string, unknown>,
    sourceFile: string,
    sourcePath: string,
  ): CardDefinition {
    const card = new CardDefinition();
    card.id = String(data.id ?? "");
    card.titleKey = String(data.title_key ?? "");
    card.textKey = String(data.text_key ?? "");
    card.artKey = String(data.art_key ?? "");
    const typeText = String(data.type ?? "action");
    card.type = ContentUtils.cardTypeFromString(typeText);
    if (card.type < 0) {
      card.type = CardType.ACTION;
    }
    card.subtype = String(data.subtype ?? "");
    card.tags = ContentUtils.toStringArray(data.tags ?? []);
    card.allowedTargetKinds = [];
    for (const kindText of ContentUtils.toStringArray(data.allowed_target_kinds ?? [])) {
      const targetKind = ContentUtils.targetKindFromString(kindText);
      if (targetKind >= 0) {
        card.allowedTargetKinds.push(targetKind);
      }
    }
    card.allowedTargetRefs = ContentUtils.toStringArray(data.allowed_target_refs ?? []);
    card.requiredTags = ContentUtils.toStringArray(data.required_tags ?? []);
    card.slotHint = String(data.slot_hint ?? "");
    card.actionCardCost = ContentUtils.toInt(data.action_card_cost ?? 0, 0);
    card.actionSlotCost = ContentUtils.toInt(data.action_slot_cost ?? 0, 0);
    card.moneyCost = ContentUtils.toInt(data.money_cost ?? 0, 0);
    card.exposureOnInsert = ContentUtils.toInt(data.exposure_on_insert ?? 0, 0);
    card.exposureOnDetonate = ContentUtils.toInt(data.exposure_on_detonate ?? 0, 0);
    card.exposureOnDiscover = ContentUtils.toInt(data.exposure_on_discover ?? 0, 0);
    card.exposureOnResolve = ContentUtils.toInt(data.exposure_on_resolve ?? 0, 0);
    card.requirements = ContentUtils.toDictionary(data.requirements ?? {});
    card.checkSpec = ContentUtils.toDictionary(data.check_spec ?? {});
    card.effectRefs = ContentUtils.toStringArray(data.effect_refs ?? []);
    card.triggerRefs = ContentUtils.toStringArray(data.trigger_refs ?? []);
    card.unique = ContentUtils.toBool(data.unique ?? false, false);
    card.perMonthLimit = ContentUtils.toInt(data.per_month_limit ?? 0, 0);
    card.limitScope = String(data.limit_scope ?? "");
    card.globalLimit = ContentUtils.toInt(data.global_limit ?? 0, 0);
    card.handLimitGroup = String(data.hand_limit_group ?? "");
    card.acquisitionRules = ContentUtils.toDictionaryArray(data.acquisition_rules ?? []);
    card.faceUp = ContentUtils.toBool(data.face_up ?? true, true);
    card.revealRule = String(data.reveal_rule ?? "");
    card.typeProfile = ContentUtils.toDictionary(data.type_profile ?? {});
    if (card.type === CardType.FACTION_FACE_UP) {
      for (const effectKey of ["next_month_effects", "intervention_effects"]) {
        if (effectKey in card.typeProfile) {
          card.typeProfile[effectKey] = ContentUtils.toStringArray(
            card.typeProfile[effectKey] ?? [],
          );
        }
      }
    }
    card.metadata = ContentUtils.toDictionary(data.metadata ?? {});
    if ("collapse_text" in data && !("collapse_text" in card.metadata)) {
      card.metadata.collapse_text = String(data.collapse_text ?? "");
    }
    card.sourceFile = sourceFile;
    card.sourcePath = sourcePath;
    return card;
  }

  override decodeTarget(
    data: Record<string, unknown>,
    sourceFile: string,
    sourcePath: string,
  ): PlacementTargetDefinition {
    const target = new PlacementTargetDefinition();
    target.id = String(data.id ?? "");
    const kindText = String(data.kind ?? ContentUtils.targetKindToString(TargetKind.SLOT));
    target.kind = ContentUtils.targetKindFromString(kindText);
    if (target.kind < 0) {
      target.kind = TargetKind.SLOT;
    }
    target.labelKey = String(data.label_key ?? "");
    target.ownerId = String(data.owner_id ?? "");
    target.subId = String(data.sub_id ?? "");
    target.capacity = ContentUtils.toInt(data.capacity ?? 1, 1);
    const accepts = ContentUtils.toDictionary(data.accepts ?? {});
    target.acceptsCardTypes = [];
    for (const typeText of ContentUtils.toStringArray(accepts.card_types ?? [])) {
      const cardType = ContentUtils.cardTypeFromString(typeText);
      if (cardType >= 0) {
        target.acceptsCardTypes.push(cardType);
      }
    }
    target.acceptsTags = ContentUtils.toStringArray(accepts.tags ?? []);
    target.acceptsCardIds = ContentUtils.toStringArray(accepts.card_ids ?? []);
    target.requirements = ContentUtils.toDictionary(data.requirements ?? {});
    target.costPolicy = ContentUtils.toDictionary(data.cost_policy ?? {});
    target.checkSpec = ContentUtils.toDictionary(data.check_spec ?? {});
    target.effectRefs = ContentUtils.toStringArray(data.effect_refs ?? []);
    const timingText = String(
      data.resolution_timing ?? ContentUtils.resolutionTimingToString(ResolutionTiming.ON_RESOLVE),
    );
    target.resolutionTiming = ContentUtils.resolutionTimingFromString(timingText);
    if (target.resolutionTiming < 0) {
      target.resolutionTiming = ResolutionTiming.ON_RESOLVE;
    }
    const visibility = ContentUtils.toDictionary(data.visibility ?? {});
    target.visible = ContentUtils.toBool(visibility.visible ?? true, true);
    target.sourceFile = sourceFile;
    target.sourcePath = sourcePath;
    return target;
  }

  override decodeFactionDeck(
    data: Record<string, unknown>,
    sourceFile: string,
    sourcePath: string,
  ): FactionDeckDefinition {
    const deck = new FactionDeckDefinition();
    deck.factionId = String(data.faction_id ?? "");
    deck.schemaVersion = ContentUtils.toInt(data.schema_version ?? 1, 1);
    const rawPool = ContentUtils.toDictionary(data.card_pool ?? {});
    const pool: Record<string, number> = {};
    for (const [key, val] of Object.entries(rawPool)) {
      pool[String(key)] = toInt(val, 0);
    }
    deck.cardPool = pool;
    deck.initialEntries = ContentUtils.toDictionaryArray(data.initial_entries ?? []);
    deck.initialComposition = ContentUtils.toDictionary(data.initial_composition ?? {});
    deck.upgradeSpecialPool = ContentUtils.toStringArray(data.upgrade_special_pool ?? []);
    deck.orderedCardIds = ContentUtils.toStringArray(data.ordered_card_ids ?? []);
    if (deck.schemaVersion === 2 && deck.orderedCardIds.length === 0) {
      for (const entry of deck.initialEntries) {
        deck.orderedCardIds.push(String(entry.card_id ?? ""));
      }
    }
    const defaultDrawPerMonth = deck.schemaVersion === 2 ? 2 : 1;
    deck.drawPerMonth = ContentUtils.toInt(
      data.draw_per_month ?? defaultDrawPerMonth,
      defaultDrawPerMonth,
    );
    deck.refillOnEmpty = ContentUtils.toBool(data.refill_on_empty ?? true, true);
    deck.sourceFile = sourceFile;
    deck.sourcePath = sourcePath;
    return deck;
  }

  override decodeLineage(data: Record<string, unknown>, sourceFile: string): LineageDefinition {
    const lineage = new LineageDefinition();
    lineage.id = String(data.id ?? "");
    lineage.displayName = String(data.display_name ?? "");
    lineage.attributes = ContentUtils.toDictionary(data.attributes ?? {});
    lineage.openingDarkCard = ContentUtils.toBool(data.opening_dark_card ?? false, false);
    lineage.initialUnlockedFaction = String(data.initial_unlocked_faction ?? "");
    lineage.initialStance = ContentUtils.toDictionary(data.initial_stance ?? {});
    lineage.openingText = String(data.opening_text ?? "");
    lineage.traitText = String(data.trait_text ?? "");
    lineage.drawbackText = String(data.drawback_text ?? "");
    lineage.sourceFile = sourceFile;
    return lineage;
  }

  override decodeFactionRelation(data: Record<string, unknown>): Record<string, unknown> {
    return {
      faction_a: String(data.faction_a ?? ""),
      faction_b: String(data.faction_b ?? ""),
    };
  }

  override decodeEnding(data: Record<string, unknown>, sourceFile: string): EndingDefinition {
    const ending = new EndingDefinition();
    ending.id = String(data.id ?? "");
    ending.outcomeName = String(data.outcome_name ?? "");
    ending.category = String(data.category ?? "");
    ending.title = String(data.title ?? "");
    ending.epilogue = String(data.epilogue ?? "");
    ending.body = String(data.body ?? "");
    ending.sourceFile = sourceFile;
    return ending;
  }

  override decodeEvent(
    data: Record<string, unknown>,
    sourceFile: string,
    sourcePath: string,
  ): Record<string, unknown> {
    const event = deepClone(data);
    event.source_file = sourceFile;
    event.source_path = sourcePath;
    return event;
  }

  override decodeRank(data: Record<string, unknown>, _sourceFile: string): RankDefinition {
    const rank = RankDefinition.fromDictionary(data);
    if (rank.id.length === 0) {
      rank.id = `${rank.factionId}.${rank.tierId}`;
    }
    return rank;
  }

  override decodeBranch(data: Record<string, unknown>, _sourceFile: string): RankBranchDefinition {
    const branch = RankBranchDefinition.fromDictionary(data);
    if (branch.id.length === 0) {
      branch.id = `${branch.factionId}.${branch.tierId}`;
    }
    return branch;
  }

  override decodeRules(data: Record<string, unknown>, sourceFile: string): RuleConfig {
    const rules = new RuleConfig();
    const defaults = new RuleConfig();
    rules.actionBudgetPerMonth = ContentUtils.toInt(data.action_budget_per_month ?? 3, 3);
    rules.actionCardsDrawnPerMonth = ContentUtils.toInt(
      data.action_cards_drawn_per_month ?? 3,
      3,
    );
    rules.eventsPerMonth = ContentUtils.toInt(data.events_per_month ?? 2, 2);
    rules.worldWillGraceMonths = ContentUtils.toInt(data.world_will_grace_months ?? 3, 3);
    rules.checkProbabilityBase = toFloat(data.check_probability_base, defaults.checkProbabilityBase);
    rules.checkProbabilitySlope = toFloat(
      data.check_probability_slope,
      defaults.checkProbabilitySlope,
    );
    rules.checkProbabilityMin = toFloat(data.check_probability_min, defaults.checkProbabilityMin);
    rules.checkProbabilityMax = toFloat(data.check_probability_max, defaults.checkProbabilityMax);
    rules.checkDifficultyCap = ContentUtils.toInt(
      data.check_difficulty_cap ?? defaults.checkDifficultyCap,
      defaults.checkDifficultyCap,
    );
    rules.darkCardInsertsPerMonth = ContentUtils.toInt(
      data.dark_card_inserts_per_month ?? RuleConfig.DEFAULT_DARK_CARD_INSERTS_PER_MONTH,
      RuleConfig.DEFAULT_DARK_CARD_INSERTS_PER_MONTH,
    );
    rules.darkCardMinMonth = ContentUtils.toInt(
      data.dark_card_min_month ?? RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH,
      RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH,
    );
    rules.factionMaxPendingDarkCards = ContentUtils.toInt(
      data.faction_max_pending_dark_cards ?? 1,
      1,
    );
    rules.factionPowerMax = ContentUtils.toInt(data.faction_power_max ?? 100, 100);
    rules.factionPowerStart = ContentUtils.toInt(data.faction_power_start ?? 50, 50);
    rules.factionPowerFaceUpRecruitBonus = ContentUtils.toInt(
      data.faction_power_face_up_recruit_bonus ?? 5,
      5,
    );
    rules.factionPowerIndustryPerMonth = ContentUtils.toInt(
      data.faction_power_industry_per_month ?? 3,
      3,
    );
    rules.factionPowerIndustryRaidPenalty = ContentUtils.toInt(
      data.faction_power_industry_raid_penalty ?? 3,
      3,
    );
    rules.factionPowerContactInsertBonus = ContentUtils.toInt(
      data.faction_power_contact_insert_bonus ?? 5,
      5,
    );
    rules.factionPowerDarkDetonatePenalty = ContentUtils.toInt(
      data.faction_power_dark_detonate_penalty ?? 10,
      10,
    );
    rules.meditationActionCost = ContentUtils.toInt(data.meditation_action_cost ?? 3, 3);
    rules.meditationExposureReduction = ContentUtils.toInt(
      data.meditation_exposure_reduction ?? 10,
      10,
    );
    rules.meditationSanityRestore = ContentUtils.toInt(data.meditation_sanity_restore ?? 1, 1);
    rules.whitewashMoneyCost = ContentUtils.toInt(data.whitewash_money_cost ?? 5, 5);
    rules.whitewashExposureReduction = ContentUtils.toInt(data.whitewash_exposure_reduction ?? 5, 5);
    rules.attributeSlotSoftCap = ContentUtils.toInt(data.attribute_slot_soft_cap ?? 5, 5);
    rules.interestAmount = ContentUtils.toInt(data.interest_amount ?? 15, 15);
    rules.interestPeriodMonths = ContentUtils.toInt(data.interest_period_months ?? 10, 10);
    rules.interestDeadlineMonths = ContentUtils.toInt(data.interest_deadline_months ?? 5, 5);
    rules.interestOverduePhysiquePenalty = ContentUtils.toInt(
      data.interest_overdue_physique_penalty ?? 15,
      15,
    );
    rules.darkEventOverrideExposure = ContentUtils.toInt(data.dark_event_override_exposure ?? 30, 30);
    rules.sanityCrisisFoldMoney = ContentUtils.toInt(data.sanity_crisis_fold_money ?? 3, 3);
    rules.erosionCrisisEraseCost = ContentUtils.toInt(data.erosion_crisis_erase_cost ?? 5, 5);
    rules.counterattackReputationPenalty = ContentUtils.toInt(
      data.counterattack_reputation_penalty ?? 2,
      2,
    );
    rules.counterattackSanityPenalty = ContentUtils.toInt(data.counterattack_sanity_penalty ?? 2, 2);
    rules.witnessPerMonth = ContentUtils.toInt(data.witness_per_month ?? 3, 3);
    rules.witnessHandLimit = ContentUtils.toInt(data.witness_hand_limit ?? 5, 5);
    rules.witnessMarketPrice = ContentUtils.toInt(data.witness_market_price ?? 3, 3);
    rules.witnessUrgentPrice = ContentUtils.toInt(data.witness_urgent_price ?? 5, 5);
    rules.sanctumDeferCost = ContentUtils.toInt(data.sanctum_defer_cost ?? 5, 5);
    rules.witnessSellNormalcyInterval = ContentUtils.toInt(
      data.witness_sell_normalcy_interval ?? 3,
      3,
    );
    rules.nonAttackBaseThreshold = ContentUtils.toInt(data.non_attack_base_threshold ?? 90, 90);
    rules.nonAttackAllCollapsedThreshold = ContentUtils.toInt(
      data.non_attack_all_collapsed_threshold ?? 30,
      30,
    );
    rules.nonAttackDarkValue = ContentUtils.toInt(data.non_attack_dark_value ?? 10, 10);
    rules.nonAttackPersonValue = ContentUtils.toInt(data.non_attack_person_value ?? 5, 5);
    rules.nonAttackItemValue = ContentUtils.toInt(data.non_attack_item_value ?? 5, 5);
    rules.nonAttackDragonReduction = ContentUtils.toInt(data.non_attack_dragon_reduction ?? 30, 30);
    rules.trialPassedHoldMonths = ContentUtils.toInt(data.trial_passed_hold_months ?? 8, 8);
    rules.nantianmenDrawStartStage = String(data.nantianmen_draw_start_stage ?? "");
    rules.industryEstablishMoneyCost = ContentUtils.toInt(
      data.industry_establish_money_cost ?? 50,
      50,
    );
    rules.industryIncomeMoneyPerMonth = ContentUtils.toInt(
      data.industry_income_money_per_month ?? 3,
      3,
    );
    rules.bLineTakeoverPenaltyMonths = ContentUtils.toInt(
      data.b_line_takeover_penalty_months ?? 2,
      2,
    );
    rules.retirementEvidenceRequired = ContentUtils.toInt(data.retirement_evidence_required ?? 6, 6);
    rules.actionCardHandLimit = ContentUtils.toInt(data.action_card_hand_limit ?? 0, 0);
    rules.personCardHandLimit = ContentUtils.toInt(data.person_card_hand_limit ?? 2, 2);
    rules.darkCardHandLimit = ContentUtils.toInt(data.dark_card_hand_limit ?? 2, 2);
  rules.darkVaultCapacity = ContentUtils.toInt(data.dark_vault_capacity ?? 3, 3);
    rules.itemCardHandLimit = ContentUtils.toInt(data.item_card_hand_limit ?? 0, 0);
    rules.darkInsertExposureFixed = ContentUtils.toInt(
      data.dark_insert_exposure_fixed ?? RuleConfig.DEFAULT_DARK_INSERT_EXPOSURE,
      RuleConfig.DEFAULT_DARK_INSERT_EXPOSURE,
    );
    rules.attributeTrainingCap = ContentUtils.toInt(
      data.attribute_training_cap ?? RuleConfig.DEFAULT_ATTRIBUTE_CAP,
      RuleConfig.DEFAULT_ATTRIBUTE_CAP,
    );
    rules.sanityMax = ContentUtils.toInt(
      data.sanity_max ?? RuleConfig.DEFAULT_SANITY_MAX,
      RuleConfig.DEFAULT_SANITY_MAX,
    );
    rules.sanityStart = ContentUtils.toInt(
      data.sanity_start ?? RuleConfig.DEFAULT_SANITY_START,
      RuleConfig.DEFAULT_SANITY_START,
    );
    rules.sanityCrisisThreshold = ContentUtils.toInt(
      data.sanity_crisis_threshold ?? RuleConfig.DEFAULT_SANITY_CRISIS_THRESHOLD,
      RuleConfig.DEFAULT_SANITY_CRISIS_THRESHOLD,
    );
    rules.sanityDarkInsertCost = ContentUtils.toInt(data.sanity_dark_insert_cost ?? 1, 1);
    rules.sanityLatePhaseDrain = ContentUtils.toInt(data.sanity_late_phase_drain ?? 1, 1);
    rules.erosionMax = ContentUtils.toInt(
      data.erosion_max ?? RuleConfig.DEFAULT_EROSION_MAX,
      RuleConfig.DEFAULT_EROSION_MAX,
    );
    rules.erosionCrisisLimit = ContentUtils.toInt(
      data.erosion_crisis_limit ?? RuleConfig.DEFAULT_EROSION_CRISIS_LIMIT,
      RuleConfig.DEFAULT_EROSION_CRISIS_LIMIT,
    );
    rules.clueBiasPercent = toFloat(data.clue_bias_percent, 70.0);
    rules.exposureDangerThreshold = ContentUtils.toInt(data.exposure_danger_threshold ?? 90, 90);
    rules.pollutionCollapseThreshold = ContentUtils.toInt(
      data.pollution_collapse_threshold ?? 100,
      100,
    );
    rules.darkCardTopInsertPollutionThreshold = ContentUtils.toInt(
      data.dark_card_top_insert_pollution_threshold ?? 60,
      60,
    );
    rules.darkInsertSuspiciousPollutionThreshold = ContentUtils.toInt(
      data.dark_insert_suspicious_pollution_threshold ??
        defaults.darkInsertSuspiciousPollutionThreshold,
      defaults.darkInsertSuspiciousPollutionThreshold,
    );
    rules.darkInsertCriticalPollutionThreshold = ContentUtils.toInt(
      data.dark_insert_critical_pollution_threshold ?? defaults.darkInsertCriticalPollutionThreshold,
      defaults.darkInsertCriticalPollutionThreshold,
    );
    rules.darkPollutionMultiplierTop = toFloat(
      data.dark_pollution_multiplier_top,
      defaults.darkPollutionMultiplierTop,
    );
    rules.darkPollutionMultiplierMiddle = toFloat(
      data.dark_pollution_multiplier_middle,
      defaults.darkPollutionMultiplierMiddle,
    );
    rules.darkPollutionMultiplierBottom = toFloat(
      data.dark_pollution_multiplier_bottom,
      defaults.darkPollutionMultiplierBottom,
    );
    rules.personDetectionPollutionThreshold = ContentUtils.toInt(
      data.person_detection_pollution_threshold ?? 30,
      30,
    );
    rules.exposureMonthlyDecayWithoutDark = ContentUtils.toInt(
      data.exposure_monthly_decay_without_dark ?? 1,
      1,
    );
    rules.factionDeckSize = ContentUtils.toInt(data.faction_deck_size ?? 10, 10);
    rules.factionDeckDrawPerMonth = ContentUtils.toInt(data.faction_deck_draw_per_month ?? 2, 2);
    rules.factionDeckReshuffleSize = ContentUtils.toInt(data.faction_deck_reshuffle_size ?? 10, 10);
    const upgradeThresholds: number[] = [];
    const rawUpgradeThresholds =
      data.faction_upgrade_thresholds ?? defaults.factionUpgradeThresholds;
    if (Array.isArray(rawUpgradeThresholds)) {
      for (const rawThreshold of rawUpgradeThresholds) {
        upgradeThresholds.push(ContentUtils.toInt(rawThreshold, 0));
      }
    }
    rules.factionUpgradeThresholds = upgradeThresholds;
    rules.collapsePropagationPollution = ContentUtils.toInt(
      data.collapse_propagation_pollution ?? defaults.collapsePropagationPollution,
      defaults.collapsePropagationPollution,
    );
    rules.sourceFile = sourceFile;
    return rules;
  }

  override encodeFactionDeck(deck: FactionDeckDefinition | null): Record<string, unknown> {
    if (deck === null) return {};
    if (deck.schemaVersion === 2) {
      return {
        schema_version: 2,
        faction_id: deck.factionId,
        initial_entries: deepClone(deck.initialEntries),
        initial_composition: deepClone(deck.initialComposition),
        upgrade_special_pool: [...deck.upgradeSpecialPool],
        draw_per_month: deck.drawPerMonth,
        refill_on_empty: deck.refillOnEmpty,
      };
    }
    return {
      faction_id: deck.factionId,
      card_pool: deepClone(deck.cardPool),
      ordered_card_ids: [...deck.orderedCardIds],
      draw_per_month: deck.drawPerMonth,
      refill_on_empty: deck.refillOnEmpty,
    };
  }

  override decodeDocument(data: Record<string, unknown>, sourceFile: string): ContentDocument {
    const kind = String(data.kind ?? "");
    let sectionKey = kind;
    if (kind === "faction_decks") {
      sectionKey = "decks";
    } else if (kind === "lineages") {
      sectionKey = "lineages";
    } else if (kind === "faction_relations") {
      sectionKey = "edges";
    } else if (kind === "events") {
      sectionKey = "events";
    } else if (kind === "endings") {
      sectionKey = "endings";
    } else if (kind === "ranks") {
      sectionKey = "ranks";
    }
    const entries: Record<string, unknown>[] = [];
    if (kind === "rules") {
      entries.push(data);
    } else if (sectionKey in data && Array.isArray(data[sectionKey])) {
      for (const item of data[sectionKey] as unknown[]) {
        if (isPlainObject(item)) {
          entries.push(item as Record<string, unknown>);
        }
      }
    }
    return ContentDocument.create(kind, entries, sourceFile);
  }
}
