import { z } from 'zod';

export const AttributeIdSchema = z.enum([
  'physique',
  'intelligence',
  'immortal_art',
  'reputation',
]);
export type AttributeId = z.infer<typeof AttributeIdSchema>;

export const FactionIdSchema = z.enum([
  'yiti',
  'jiulv',
  'data_sanctum',
  'nantianmen',
]);
export type FactionId = z.infer<typeof FactionIdSchema>;

export const StanceSchema = z.enum(['neutral', 'friendly', 'hostile']);
export type Stance = z.infer<typeof StanceSchema>;

export const CardTypeSchema = z.enum([
  'action',
  'dark',
  'empty',
  'faction_face_up',
  'item',
  'person',
  'contact',
]);
export type CardType = z.infer<typeof CardTypeSchema>;

export const AttributesRecordSchema = z
  .object({
    physique: z.number().int().optional(),
    intelligence: z.number().int().optional(),
    immortal_art: z.number().int().optional(),
    reputation: z.number().int().optional(),
  })
  .passthrough();
export type AttributesRecord = z.infer<typeof AttributesRecordSchema>;

export const CheckSpecSchema = z
  .object({
    type: z.enum(['threshold', 'probability']).optional(),
    attribute: AttributeIdSchema.optional(),
    difficulty: z.number().int().optional(),
    chance_percent: z.number().optional(),
  })
  .passthrough();
export type CheckSpec = z.infer<typeof CheckSpecSchema>;

export const MonthIntervalRequirementSchema = z.object({
  type: z.literal('month_interval'),
  flag_key: z.string(),
  interval: z.number().int(),
});

export const HandTypeLimitRequirementSchema = z.object({
  type: z.literal('hand_type_limit'),
  hand_type: z.string(),
  limit: z.number().int(),
});

export const TargetRequirementSpecSchema = z
  .object({
    resource: z.string().optional(),
    min: z.number().int().optional(),
    timing: z.string().optional(),
    month_interval: MonthIntervalRequirementSchema.optional(),
    hand_type_limit: HandTypeLimitRequirementSchema.optional(),
  })
  .passthrough();
export type TargetRequirementSpec = z.infer<typeof TargetRequirementSpecSchema>;

export const AcquisitionRuleSchema = z.object({
  channel: z.string(),
  unlock_month: z.number().int(),
  max_count: z.number().int(),
});
export type AcquisitionRule = z.infer<typeof AcquisitionRuleSchema>;
