// Source: Myriad_Ruin/src/cards/content/rule_config.gd

export class RuleConfig {
  static readonly DEFAULT_ATTRIBUTE_CAP = 99;
  static readonly DEFAULT_SANITY_MAX = 10;
  static readonly DEFAULT_SANITY_START = 10;
  static readonly DEFAULT_SANITY_CRISIS_THRESHOLD = 5;
  static readonly DEFAULT_EROSION_MAX = 5;
  static readonly DEFAULT_EROSION_CRISIS_LIMIT = 2;
  static readonly DEFAULT_DARK_INSERT_EXPOSURE = 2;
  static readonly DEFAULT_DARK_CARD_MIN_MONTH = 4;
  static readonly DEFAULT_DARK_CARD_INSERTS_PER_MONTH = 1;

  actionBudgetPerMonth = 3;
  actionCardsDrawnPerMonth = 3;
  eventsPerMonth = 2;
  worldWillGraceMonths = 3;

  checkProbabilityBase = 50.0;
  checkProbabilitySlope = 10.0;
  checkProbabilityMin = 5.0;
  checkProbabilityMax = 95.0;
  checkDifficultyCap = 6;

  darkCardInsertsPerMonth = RuleConfig.DEFAULT_DARK_CARD_INSERTS_PER_MONTH;
  darkCardMinMonth = RuleConfig.DEFAULT_DARK_CARD_MIN_MONTH;
  factionMaxPendingDarkCards = 1;
  factionPowerMax = 100;
  factionPowerStart = 50;
  factionPowerFaceUpRecruitBonus = 5;
  factionPowerIndustryPerMonth = 3;
  factionPowerIndustryRaidPenalty = 3;
  factionPowerContactInsertBonus = 5;
  factionPowerDarkDetonatePenalty = 10;
  meditationActionCost = 3;
  meditationExposureReduction = 10;
  meditationSanityRestore = 1;
  whitewashMoneyCost = 5;
  whitewashExposureReduction = 5;
  attributeSlotSoftCap = 5;
  interestAmount = 15;
  interestPeriodMonths = 10;
  interestDeadlineMonths = 5;
  interestOverduePhysiquePenalty = 15;
  darkEventOverrideExposure = 30;
  sanityCrisisFoldMoney = 3;
  erosionCrisisEraseCost = 5;
  counterattackReputationPenalty = 2;
  counterattackSanityPenalty = 2;
  witnessPerMonth = 3;
  witnessHandLimit = 5;
  witnessMarketPrice = 3;
  witnessUrgentPrice = 5;
  sanctumDeferCost = 5;
  witnessSellNormalcyInterval = 3;
  darkCardHandLimit = 2;
  /** 暗牌仓：不占手牌的囤牌位（2026-11-28） */
  darkVaultCapacity = 3;
  darkCardTopInsertPollutionThreshold = 60;
  darkInsertSuspiciousPollutionThreshold = 30;
  darkInsertCriticalPollutionThreshold = 60;
  darkPollutionMultiplierTop = 1.5;
  darkPollutionMultiplierMiddle = 1.0;
  darkPollutionMultiplierBottom = 0.6;

  attributeTrainingCap = RuleConfig.DEFAULT_ATTRIBUTE_CAP;
  sanityMax = RuleConfig.DEFAULT_SANITY_MAX;
  sanityStart = RuleConfig.DEFAULT_SANITY_START;
  sanityCrisisThreshold = RuleConfig.DEFAULT_SANITY_CRISIS_THRESHOLD;
  sanityDarkInsertCost = 1;
  sanityLatePhaseDrain = 1;
  erosionMax = RuleConfig.DEFAULT_EROSION_MAX;
  erosionCrisisLimit = RuleConfig.DEFAULT_EROSION_CRISIS_LIMIT;
  darkInsertExposureFixed = RuleConfig.DEFAULT_DARK_INSERT_EXPOSURE;
  clueBiasPercent = 70.0;

  actionCardHandLimit = 0;
  personCardHandLimit = 2;
  itemCardHandLimit = 0;

  exposureDangerThreshold = 90;
  pollutionCollapseThreshold = 100;
  personDetectionPollutionThreshold = 30;
  exposureMonthlyDecayWithoutDark = 1;

  factionDeckSize = 10;
  factionDeckDrawPerMonth = 2;
  factionDeckReshuffleSize = 10;
  factionUpgradeThresholds: number[] = [30, 60];
  collapsePropagationPollution = 30;

  nonAttackBaseThreshold = 90;
  nonAttackAllCollapsedThreshold = 30;
  nonAttackDarkValue = 10;
  nonAttackPersonValue = 5;
  nonAttackItemValue = 5;
  nonAttackDragonReduction = 30;
  trialPassedHoldMonths = 8;
  nantianmenDrawStartStage = "";
  industryEstablishMoneyCost = 50;
  industryIncomeMoneyPerMonth = 3;
  bLineTakeoverPenaltyMonths = 2;
  retirementEvidenceRequired = 6;

  sourceFile = "";

  copyConfig(): RuleConfig {
    const copy = new RuleConfig();
    copy.actionBudgetPerMonth = this.actionBudgetPerMonth;
    copy.actionCardsDrawnPerMonth = this.actionCardsDrawnPerMonth;
    copy.eventsPerMonth = this.eventsPerMonth;
    copy.checkProbabilityBase = this.checkProbabilityBase;
    copy.checkProbabilitySlope = this.checkProbabilitySlope;
    copy.checkProbabilityMin = this.checkProbabilityMin;
    copy.checkProbabilityMax = this.checkProbabilityMax;
    copy.checkDifficultyCap = this.checkDifficultyCap;
    copy.darkCardInsertsPerMonth = this.darkCardInsertsPerMonth;
    copy.darkCardMinMonth = this.darkCardMinMonth;
    copy.factionMaxPendingDarkCards = this.factionMaxPendingDarkCards;
    copy.factionPowerMax = this.factionPowerMax;
    copy.factionPowerStart = this.factionPowerStart;
    copy.factionPowerFaceUpRecruitBonus = this.factionPowerFaceUpRecruitBonus;
    copy.factionPowerIndustryPerMonth = this.factionPowerIndustryPerMonth;
    copy.factionPowerIndustryRaidPenalty = this.factionPowerIndustryRaidPenalty;
    copy.factionPowerContactInsertBonus = this.factionPowerContactInsertBonus;
    copy.factionPowerDarkDetonatePenalty = this.factionPowerDarkDetonatePenalty;
    copy.meditationActionCost = this.meditationActionCost;
    copy.meditationExposureReduction = this.meditationExposureReduction;
    copy.meditationSanityRestore = this.meditationSanityRestore;
    copy.whitewashMoneyCost = this.whitewashMoneyCost;
    copy.whitewashExposureReduction = this.whitewashExposureReduction;
    copy.attributeSlotSoftCap = this.attributeSlotSoftCap;
    copy.interestAmount = this.interestAmount;
    copy.interestPeriodMonths = this.interestPeriodMonths;
    copy.interestDeadlineMonths = this.interestDeadlineMonths;
    copy.interestOverduePhysiquePenalty = this.interestOverduePhysiquePenalty;
    copy.darkEventOverrideExposure = this.darkEventOverrideExposure;
    copy.sanityCrisisFoldMoney = this.sanityCrisisFoldMoney;
    copy.erosionCrisisEraseCost = this.erosionCrisisEraseCost;
    copy.counterattackReputationPenalty = this.counterattackReputationPenalty;
    copy.counterattackSanityPenalty = this.counterattackSanityPenalty;
    copy.witnessPerMonth = this.witnessPerMonth;
    copy.witnessHandLimit = this.witnessHandLimit;
    copy.witnessMarketPrice = this.witnessMarketPrice;
    copy.witnessUrgentPrice = this.witnessUrgentPrice;
    copy.sanctumDeferCost = this.sanctumDeferCost;
    copy.witnessSellNormalcyInterval = this.witnessSellNormalcyInterval;
    copy.darkCardHandLimit = this.darkCardHandLimit;
    copy.darkVaultCapacity = this.darkVaultCapacity;
    copy.darkCardTopInsertPollutionThreshold = this.darkCardTopInsertPollutionThreshold;
    copy.darkInsertSuspiciousPollutionThreshold = this.darkInsertSuspiciousPollutionThreshold;
    copy.darkInsertCriticalPollutionThreshold = this.darkInsertCriticalPollutionThreshold;
    copy.darkPollutionMultiplierTop = this.darkPollutionMultiplierTop;
    copy.darkPollutionMultiplierMiddle = this.darkPollutionMultiplierMiddle;
    copy.darkPollutionMultiplierBottom = this.darkPollutionMultiplierBottom;
    copy.actionCardHandLimit = this.actionCardHandLimit;
    copy.personCardHandLimit = this.personCardHandLimit;
    copy.itemCardHandLimit = this.itemCardHandLimit;
    copy.exposureDangerThreshold = this.exposureDangerThreshold;
    copy.worldWillGraceMonths = this.worldWillGraceMonths;
    copy.pollutionCollapseThreshold = this.pollutionCollapseThreshold;
    copy.personDetectionPollutionThreshold = this.personDetectionPollutionThreshold;
    copy.exposureMonthlyDecayWithoutDark = this.exposureMonthlyDecayWithoutDark;
    copy.factionDeckSize = this.factionDeckSize;
    copy.factionDeckDrawPerMonth = this.factionDeckDrawPerMonth;
    copy.factionDeckReshuffleSize = this.factionDeckReshuffleSize;
    copy.factionUpgradeThresholds = [...this.factionUpgradeThresholds];
    copy.collapsePropagationPollution = this.collapsePropagationPollution;
    copy.attributeTrainingCap = this.attributeTrainingCap;
    copy.sanityMax = this.sanityMax;
    copy.sanityStart = this.sanityStart;
    copy.sanityCrisisThreshold = this.sanityCrisisThreshold;
    copy.sanityDarkInsertCost = this.sanityDarkInsertCost;
    copy.sanityLatePhaseDrain = this.sanityLatePhaseDrain;
    copy.erosionMax = this.erosionMax;
    copy.erosionCrisisLimit = this.erosionCrisisLimit;
    copy.darkInsertExposureFixed = this.darkInsertExposureFixed;
    copy.clueBiasPercent = this.clueBiasPercent;
    copy.nonAttackBaseThreshold = this.nonAttackBaseThreshold;
    copy.nonAttackAllCollapsedThreshold = this.nonAttackAllCollapsedThreshold;
    copy.nonAttackDarkValue = this.nonAttackDarkValue;
    copy.nonAttackPersonValue = this.nonAttackPersonValue;
    copy.nonAttackItemValue = this.nonAttackItemValue;
    copy.nonAttackDragonReduction = this.nonAttackDragonReduction;
    copy.trialPassedHoldMonths = this.trialPassedHoldMonths;
    copy.nantianmenDrawStartStage = this.nantianmenDrawStartStage;
    copy.industryEstablishMoneyCost = this.industryEstablishMoneyCost;
    copy.industryIncomeMoneyPerMonth = this.industryIncomeMoneyPerMonth;
    copy.bLineTakeoverPenaltyMonths = this.bLineTakeoverPenaltyMonths;
    copy.retirementEvidenceRequired = this.retirementEvidenceRequired;
    copy.sourceFile = this.sourceFile;
    return copy;
  }

  darkInsertUnlocked(month: number): boolean {
    return month >= this.darkCardMinMonth;
  }
}
