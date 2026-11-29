import { z } from 'zod';
import {
  AcquisitionRuleSchema,
  AttributesRecordSchema,
  CardTypeSchema,
  CheckSpecSchema,
  FactionIdSchema,
} from './common';

const BaseCardFields = {
  id: z.string().min(1),
  title_key: z.string(),
  text_key: z.string(),
  art_key: z.string().optional().default(''),
  type: CardTypeSchema,
  subtype: z.string().optional().default(''),
  tags: z.array(z.string()).optional().default([]),
  allowed_target_kinds: z.array(z.string()).optional().default([]),
  allowed_target_refs: z.array(z.string()).optional().default([]),
  required_tags: z.array(z.string()).optional().default([]),
  slot_hint: z.string().optional().default(''),
  action_card_cost: z.number().int().optional().default(0),
  action_slot_cost: z.number().int().optional().default(0),
  money_cost: z.number().int().optional().default(0),
  exposure_on_insert: z.number().int().optional().default(0),
  exposure_on_detonate: z.number().int().optional().default(0),
  exposure_on_discover: z.number().int().optional().default(0),
  exposure_on_resolve: z.number().int().optional().default(0),
  requirements: z.record(z.unknown()).optional().default({}),
  check_spec: CheckSpecSchema.optional().default({}),
  effect_refs: z.array(z.string()).optional().default([]),
  trigger_refs: z.array(z.string()).optional().default([]),
  unique: z.boolean().optional().default(false),
  per_month_limit: z.number().int().optional().default(0),
  limit_scope: z.string().optional().default(''),
  global_limit: z.number().int().optional().default(0),
  hand_limit_group: z.string().optional().default(''),
  acquisition_rules: z.array(AcquisitionRuleSchema).optional().default([]),
  face_up: z.boolean().optional().default(true),
  reveal_rule: z.string().optional().default(''),
  collapse_text: z.string().optional(),
  metadata: z
    .object({
      display_name: z.string().optional(),
      display_text: z.string().optional(),
    })
    .passthrough()
    .optional()
    .default({}),
};

export const ActionCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('action'),
  type_profile: z.object({ kind: z.string() }).passthrough(),
});

export const DarkCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('dark'),
  collapse_text: z.string(),
  type_profile: z
    .object({
      handler_id: z.string(),
      pollution_on_detonate: z.number().int(),
      effect_text: z.string(),
      effect_text_en: z.string().optional(),
      exposure_on_detonate: z.number().int().optional(),
    })
    .passthrough(),
});

export const EmptyCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('empty'),
  type_profile: z.object({ handler_id: z.literal('empty') }).passthrough(),
});

export const FactionFaceUpCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('faction_face_up'),
  type_profile: z
    .object({
      faction_id: z.union([FactionIdSchema, z.literal('common')]),
      role: z.literal('face_up'),
      deck_owner: z.string().optional(),
      next_month_effects: z.array(z.string()).optional().default([]),
      intervention_effects: z.array(z.string()).optional().default([]),
    })
    .passthrough(),
});

export const ItemCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('item'),
  type_profile: z
    .object({
      faction_id: FactionIdSchema.optional(),
      use_effects: z.array(z.string()).optional(),
      consumable: z.boolean().optional(),
    })
    .passthrough(),
});

export const PersonPathBranchSchema = z.object({
  path_index: z.number().int(),
  name: z.string(),
  origin: z.string(),
  craft: z.string(),
  target_faction: FactionIdSchema,
  attribute_deltas: AttributesRecordSchema,
  monthly_resource: z.record(z.number().int()),
  death_trigger: z.string(),
  /** 四段支线文案（从 Godot person_quest_copy.json 合并进 people.json） */
  steps: z
    .array(
      z
        .object({
          stage: z.number().int(),
          text: z.string(),
        })
        .passthrough(),
    )
    .optional()
    .default([]),
});
export type PersonPathBranch = z.infer<typeof PersonPathBranchSchema>;

export const PersonCardSchema = z.object({
  ...BaseCardFields,
  type: z.literal('person'),
  type_profile: z
    .object({
      origin: z.string(),
      craft: z.string(),
      guarantor: z.string(),
      expires_month: z.number().int(),
      attributes: AttributesRecordSchema,
      demand: z.object({
        money: z.number().int(),
        description: z.string(),
      }),
      path_branches: z.array(PersonPathBranchSchema).length(3),
    })
    .passthrough(),
});

export const PlaceholderCardSchema = z.object({
  ...BaseCardFields,
  type: z.enum(['person', 'contact']),
  subtype: z.literal('placeholder'),
  type_profile: z
    .object({
      origin: z.string(),
      craft: z.string(),
      guarantor: z.string(),
      expires_month: z.number().int(),
    })
    .passthrough(),
});

export const AnyCardSchema = z.union([
  ActionCardSchema,
  DarkCardSchema,
  EmptyCardSchema,
  FactionFaceUpCardSchema,
  ItemCardSchema,
  PersonCardSchema,
  PlaceholderCardSchema,
]);
export type CardDef = z.infer<typeof AnyCardSchema>;

export const ActionsDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(ActionCardSchema),
});
export type ActionsDocument = z.infer<typeof ActionsDocumentSchema>;

export const DarksDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(DarkCardSchema),
});
export type DarksDocument = z.infer<typeof DarksDocumentSchema>;

export const EmptiesDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(EmptyCardSchema),
});
export type EmptiesDocument = z.infer<typeof EmptiesDocumentSchema>;

export const FactionFaceUpDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(FactionFaceUpCardSchema),
});
export type FactionFaceUpDocument = z.infer<typeof FactionFaceUpDocumentSchema>;

export const ItemsDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(ItemCardSchema),
});
export type ItemsDocument = z.infer<typeof ItemsDocumentSchema>;

export const PeopleDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(PersonCardSchema),
});
export type PeopleDocument = z.infer<typeof PeopleDocumentSchema>;

export const PeoplePlaceholdersDocumentSchema = z.object({
  kind: z.literal('cards'),
  cards: z.array(PlaceholderCardSchema),
});
export type PeoplePlaceholdersDocument = z.infer<typeof PeoplePlaceholdersDocumentSchema>;
