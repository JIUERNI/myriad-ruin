import { z } from 'zod';
import {
  AttributeIdSchema,
  AttributesRecordSchema,
  FactionIdSchema,
  StanceSchema,
} from './common';

export const EffectDefSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    'attribute',
    'clue',
    'contact',
    'dark_card',
    'exposure',
    'faction_intel',
    'faction_personnel',
    'faction_pollution',
    'faction_power',
    'faction_stance',
    'hand_card_remove',
    'industry_raid',
    'location_close',
    'money',
    'person',
    'sanity',
  ]),
  params: z.record(z.unknown()),
  when: z.enum(['always', 'failure', 'success']),
  display_text: z.string().optional().default(''),
  notes: z.string().optional(),
});
export type EffectDef = z.infer<typeof EffectDefSchema>;

export const EffectsDocumentSchema = z.object({
  kind: z.literal('effects'),
  effects: z.array(EffectDefSchema),
});
export type EffectsDocument = z.infer<typeof EffectsDocumentSchema>;

export const EventTriggerSchema = z
  .object({
    min_month: z.number().int().optional(),
    min_exposure: z.number().int().optional(),
    min_months_without_dark: z.number().int().optional(),
    min_takeover_pressure: z.number().int().optional(),
    lineage_id: z.string().optional(),
    industry_active: z.array(FactionIdSchema).optional(),
    min_pollution: z.record(FactionIdSchema, z.number().int()).optional(),
    min_attribute: AttributesRecordSchema.optional(),
    min_dark_inserts_by_faction: z.record(FactionIdSchema, z.number().int()).optional(),
  })
  .passthrough();
export type EventTrigger = z.infer<typeof EventTriggerSchema>;

export const EventCostSchema = z
  .object({
    money: z.number().int().optional(),
    hand_type: z.string().optional(),
    count: z.number().int().optional(),
  })
  .passthrough();
export type EventCost = z.infer<typeof EventCostSchema>;

export const EventCheckSchema = z.object({
  attribute: AttributeIdSchema,
  difficulty: z.number().int(),
});
export type EventCheck = z.infer<typeof EventCheckSchema>;

export const EventDefSchema = z.object({
  id: z.string().min(1),
  display_name: z.string().min(1),
  category: z.string().min(1),
  display_text: z.string().min(1),
  trigger: EventTriggerSchema,
  accept_cost: EventCostSchema,
  accept_effects: z.array(z.string()),
  accept_text: z.string().optional(),
  decline_effects: z.array(z.string()),
  decline_text: z.string().optional(),
  attribute_check: EventCheckSchema.nullable(),
  per_month_weight: z.number().int(),
  one_shot: z.boolean().optional(),
  requires_counterattack: z.boolean().optional(),
  dark_override_effects: z.array(z.string()).optional(),
  collapse_text: z.string().optional(),
  notes: z.string().optional(),
});
export type EventDef = z.infer<typeof EventDefSchema>;

export const EventsDocumentSchema = z.object({
  kind: z.literal('events'),
  events: z.array(EventDefSchema),
});
export type EventsDocument = z.infer<typeof EventsDocumentSchema>;

export const LineageDefSchema = z.object({
  id: z.string().min(1),
  display_name: z.string().min(1),
  attributes: z.object({
    physique: z.number().int(),
    intelligence: z.number().int(),
    immortal_art: z.number().int(),
    reputation: z.number().int(),
  }),
  // 2026-11-28：家世只决定属性；这三样改可选
  opening_dark_card: z.boolean().optional(),
  initial_unlocked_faction: FactionIdSchema,
  initial_stance: z.record(FactionIdSchema, StanceSchema),
  opening_text: z.string(),
  trait_text: z.string().optional(),
  drawback_text: z.string().optional(),
});
export type LineageDef = z.infer<typeof LineageDefSchema>;

export const LineagesDocumentSchema = z.object({
  kind: z.literal('lineages'),
  lineages: z.array(LineageDefSchema),
});
export type LineagesDocument = z.infer<typeof LineagesDocumentSchema>;

export const FactionRelationEdgeSchema = z.object({
  faction_a: FactionIdSchema,
  faction_b: FactionIdSchema,
});
export type FactionRelationEdge = z.infer<typeof FactionRelationEdgeSchema>;

export const FactionRelationsDocumentSchema = z.object({
  kind: z.literal('faction_relations'),
  edges: z.array(FactionRelationEdgeSchema),
});
export type FactionRelationsDocument = z.infer<typeof FactionRelationsDocumentSchema>;

export const EndingDefSchema = z.object({
  id: z.string().min(1),
  outcome_name: z.string().min(1),
  category: z.enum(['victory', 'failure']),
  title: z.string().min(1),
  body: z.string().min(1),
});
export type EndingDef = z.infer<typeof EndingDefSchema>;

export const EndingsDocumentSchema = z.object({
  kind: z.literal('endings'),
  endings: z.array(EndingDefSchema),
});
export type EndingsDocument = z.infer<typeof EndingsDocumentSchema>;

export const RankTierIdSchema = z.enum(['white', 'cyan', 'vermilion', 'black']);
export type RankTierId = z.infer<typeof RankTierIdSchema>;

export const RankDefSchema = z.object({
  id: z.string().min(1),
  faction_id: FactionIdSchema,
  tier_id: RankTierIdSchema,
  tier_index: z.number().int(),
  display_name: z.string().min(1),
  required_branches: z.number().int(),
  upgrade_cost: z.record(z.number().int()),
  permissions: z.record(z.union([z.boolean(), z.number().int()])),
});
export type RankDef = z.infer<typeof RankDefSchema>;

export const RanksDocumentSchema = z.object({
  kind: z.literal('ranks'),
  ranks: z.array(RankDefSchema),
});
export type RanksDocument = z.infer<typeof RanksDocumentSchema>;

export const BranchConditionSchema = z
  .object({
    min_month: z.number().int().optional(),
    min_clues: z.number().int().optional(),
    min_exposure: z.number().int().optional(),
    min_evidence: z.number().int().optional(),
    min_attribute: AttributesRecordSchema.optional(),
  })
  .passthrough();

export const BranchRewardsSchema = z
  .object({
    special_item: z.string().optional(),
    money: z.number().int().optional(),
    power: z
      .object({
        faction_id: FactionIdSchema,
        amount: z.number().int(),
      })
      .optional(),
    permissions: z.array(z.string()).optional(),
    flags: z.record(z.boolean()).optional(),
    dragon_tamed: z.boolean().optional(),
    truth_exposed: z.boolean().optional(),
    evidence: z.array(z.string()).optional(),
  })
  .passthrough();

export const BranchDefSchema = z.object({
  id: z.string().min(1),
  faction_id: FactionIdSchema,
  tier_id: RankTierIdSchema,
  kind: z.string().min(1),
  display_name: z.string().min(1),
  description: z.string(),
  condition: BranchConditionSchema,
  completion: z.enum(['auto', 'claim']),
  rewards: BranchRewardsSchema,
});
export type BranchDef = z.infer<typeof BranchDefSchema>;

export const BranchesDocumentSchema = z.object({
  kind: z.literal('branches'),
  branches: z.array(BranchDefSchema),
});
export type BranchesDocument = z.infer<typeof BranchesDocumentSchema>;
