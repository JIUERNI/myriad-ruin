import { z } from 'zod';

export const OpeningVnDocumentSchema = z.object({
  prelude: z.array(z.string()),
  closing: z.array(z.string()),
  lineages: z.record(z.string(), z.array(z.string())),
});
export type OpeningVnDocument = z.infer<typeof OpeningVnDocumentSchema>;

export const TutorialAdvanceSchema = z.object({
  type: z.enum([
    'dark_card_staged',
    'dark_inserted',
    'faction_open',
    'faction_vision_extended',
    'hand_selected',
    'location_card_staged',
    'location_open',
    'location_slot_occupied',
    'manual',
    'month_at_least',
    'page',
  ]),
  location_id: z.string().optional(),
  slot_index: z.number().int().optional(),
  page: z.string().optional(),
  value: z.number().int().optional(),
});
export type TutorialAdvance = z.infer<typeof TutorialAdvanceSchema>;

export const TutorialStepSchema = z.object({
  id: z.string().min(1),
  chapter: z.string(),
  title: z.string(),
  body: z.string(),
  why: z.string(),
  targets: z.array(z.string()),
  blocking: z.boolean(),
  advance: TutorialAdvanceSchema,
  coach_after: z.boolean().optional(),
  voice: z.string().optional(),
});
export type TutorialStep = z.infer<typeof TutorialStepSchema>;

export const FirstRunTutorialDocumentSchema = z.object({
  id: z.string().min(1),
  lineage_id: z.string().min(1),
  seed: z.number().int(),
  title: z.string(),
  steps: z.array(TutorialStepSchema),
});
export type FirstRunTutorialDocument = z.infer<typeof FirstRunTutorialDocumentSchema>;
