import { z } from 'zod';
import {
  CardTypeSchema,
  CheckSpecSchema,
  FactionIdSchema,
  TargetRequirementSpecSchema,
} from './common';

export const FactionDeckEntrySpecSchema = z.object({
  entry_id: z.string().min(1),
  card_id: z.string().min(1),
  role: z.enum(['common', 'special', 'empty']),
});
export type FactionDeckEntrySpec = z.infer<typeof FactionDeckEntrySpecSchema>;

export const FactionDeckDefinitionSchema = z.object({
  faction_id: FactionIdSchema,
  schema_version: z.literal(2),
  draw_per_month: z.number().int(),
  refill_on_empty: z.boolean(),
  initial_composition: z.object({
    common: z.number().int(),
    special: z.number().int(),
    empty: z.number().int(),
  }),
  initial_entries: z.array(FactionDeckEntrySpecSchema),
  upgrade_special_pool: z.array(z.string().min(1)),
});
export type FactionDeckDef = z.infer<typeof FactionDeckDefinitionSchema>;

export const FactionDecksDocumentSchema = z.object({
  kind: z.literal('faction_decks'),
  decks: z.array(FactionDeckDefinitionSchema),
});
export type FactionDecksDocument = z.infer<typeof FactionDecksDocumentSchema>;

export const TargetAcceptsSchema = z.object({
  card_types: z.array(CardTypeSchema),
  tags: z.array(z.string()),
  card_ids: z.array(z.string()),
});

export const TargetCostPolicySchema = z.object({
  uses_action_budget: z.boolean(),
  requires_action_card: z.boolean(),
  money_cost: z.number().int(),
});

export const TargetDefSchema = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  label_key: z.string().min(1),
  owner_id: z.string(),
  sub_id: z.string(),
  capacity: z.number().int(),
  accepts: TargetAcceptsSchema,
  requirements: TargetRequirementSpecSchema,
  cost_policy: TargetCostPolicySchema,
  resolution_timing: z.string(),
  visibility: z.object({
    visible: z.boolean(),
  }),
  check_spec: CheckSpecSchema.optional().default({}),
  effect_refs: z.array(z.string()).optional().default([]),
});
export type TargetDef = z.infer<typeof TargetDefSchema>;

export const TargetsDecksDocumentSchema = z.object({
  kind: z.literal('targets'),
  targets: z.array(TargetDefSchema.extend({ kind: z.literal('deck') })),
});
export type TargetsDecksDocument = z.infer<typeof TargetsDecksDocumentSchema>;

export const TargetsSlotsDocumentSchema = z.object({
  kind: z.literal('targets'),
  targets: z.array(TargetDefSchema.extend({ kind: z.literal('slot') })),
});
export type TargetsSlotsDocument = z.infer<typeof TargetsSlotsDocumentSchema>;

export const TargetsFactionDecksDocumentSchema = z.object({
  kind: z.literal('targets'),
  targets: z.array(TargetDefSchema.extend({ kind: z.literal('faction_deck') })),
});
export type TargetsFactionDecksDocument = z.infer<typeof TargetsFactionDecksDocumentSchema>;

export const TargetsFactionNodesDocumentSchema = z.object({
  kind: z.literal('targets'),
  targets: z.array(
    TargetDefSchema.extend({
      kind: z.enum(['faction_intel', 'faction_personnel']),
    }),
  ),
});
export type TargetsFactionNodesDocument = z.infer<typeof TargetsFactionNodesDocumentSchema>;
