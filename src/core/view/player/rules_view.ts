// Source: Myriad_Ruin/src/cards/view/player/rules_view.gd

import { RuleConfig } from "../../content/rule_config";
import { PlayerView } from "./player_view";
import { ViewRequest } from "./view_request";

export class RulesView extends PlayerView {
  exposureDangerThreshold = 0;
  pollutionCollapseThreshold = 0;
  darkCardTopInsertPollutionThreshold = 0;
  darkCardMinMonth = 4;
  actionBudgetPerMonth = 0;
  meditationActionCost = 3;
  meditationExposureReduction = 10;
  meditationSanityRestore = 1;
  whitewashMoneyCost = 5;
  whitewashExposureReduction = 5;
  interestAmount = 15;
  nonAttackBaseThreshold = 90;

  constructor() {
    super(ViewRequest.RULES);
  }

  override toViewData(): Record<string, never> {
    return {};
  }

  override toDictionary(): Record<string, number> {
    return {
      exposure_danger_threshold: this.exposureDangerThreshold,
      pollution_collapse_threshold: this.pollutionCollapseThreshold,
      dark_card_top_insert_pollution_threshold: this.darkCardTopInsertPollutionThreshold,
      dark_card_min_month: this.darkCardMinMonth,
      action_budget_per_month: this.actionBudgetPerMonth,
      meditation_action_cost: this.meditationActionCost,
      meditation_exposure_reduction: this.meditationExposureReduction,
      meditation_sanity_restore: this.meditationSanityRestore,
      whitewash_money_cost: this.whitewashMoneyCost,
      whitewash_exposure_reduction: this.whitewashExposureReduction,
      interest_amount: this.interestAmount,
      non_attack_base_threshold: this.nonAttackBaseThreshold,
    };
  }

  static fromRule(rule: RuleConfig | null): RulesView {
    const view = new RulesView();
    const source = rule !== null ? rule : new RuleConfig();
    view.exposureDangerThreshold = source.exposureDangerThreshold;
    view.pollutionCollapseThreshold = source.pollutionCollapseThreshold;
    view.darkCardTopInsertPollutionThreshold = source.darkCardTopInsertPollutionThreshold;
    view.darkCardMinMonth = source.darkCardMinMonth;
    view.actionBudgetPerMonth = source.actionBudgetPerMonth;
    view.meditationActionCost = source.meditationActionCost;
    view.meditationExposureReduction = source.meditationExposureReduction;
    view.meditationSanityRestore = source.meditationSanityRestore;
    view.whitewashMoneyCost = source.whitewashMoneyCost;
    view.whitewashExposureReduction = source.whitewashExposureReduction;
    view.interestAmount = source.interestAmount;
    view.nonAttackBaseThreshold = source.nonAttackBaseThreshold;
    return view;
  }
}
