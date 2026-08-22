import { z } from 'zod';

export const CONTRACT_VERSION = 'v1' as const;

const IdentifierSchema = z.string().trim().min(1).max(64);
const LabelSchema = z.string().trim().min(1).max(120);

export const LocationSchema = z
  .object({
    id: IdentifierSchema,
    name: LabelSchema
  })
  .strict();

export const NpcSummarySchema = z
  .object({
    id: IdentifierSchema,
    name: LabelSchema,
    identity: LabelSchema,
    personality: z.string().trim().min(1).max(500),
    locationId: IdentifierSchema,
    status: LabelSchema,
    currentAction: LabelSchema
  })
  .strict();

export const ActionRecordSchema = z
  .object({
    turn: z.number().int().nonnegative(),
    action: LabelSchema,
    description: z.string().trim().min(1).max(500)
  })
  .strict();

export const WorldResponseSchema = z
  .object({
    townName: LabelSchema,
    turn: z.number().int().nonnegative(),
    time: LabelSchema,
    locations: z.array(LocationSchema).min(2),
    npcs: z.array(NpcSummarySchema).min(2)
  })
  .strict();

export const NpcDetailResponseSchema = NpcSummarySchema.extend({
  recentActions: z
    .array(ActionRecordSchema)
    .max(3)
    .refine(
      (actions) => actions.every((item, index) => index === 0 || item.turn <= actions[index - 1]!.turn),
      { message: 'recentActions must be ordered by descending turn' }
    )
}).strict();

export const ErrorResponseSchema = z
  .object({
    error: z
      .object({
        code: IdentifierSchema,
        message: z.string().trim().min(1).max(500)
      })
      .strict()
  })
  .strict();

const DecisionReasonSchema = z.string().trim().min(1).max(500);

export const DecisionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('move'),
      target: IdentifierSchema,
      reason: DecisionReasonSchema
    })
    .strict(),
  z
    .object({
      action: z.literal('work'),
      target: IdentifierSchema.optional(),
      reason: DecisionReasonSchema
    })
    .strict(),
  z
    .object({
      action: z.literal('rest'),
      reason: DecisionReasonSchema
    })
    .strict()
]);

export const TickActionSchema = z
  .object({
    npcId: IdentifierSchema,
    decision: DecisionSchema
  })
  .strict();

export const TickResponseSchema = z
  .object({
    world: WorldResponseSchema,
    actions: z.array(TickActionSchema).min(1)
  })
  .strict();

export const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(280)
  })
  .strict();

export const ChatResponseSchema = z
  .object({
    reply: z.string().trim().min(1).max(2_000),
    mode: z.enum(['ai', 'mock'])
  })
  .strict();

export type Location = z.infer<typeof LocationSchema>;
export type NpcSummary = z.infer<typeof NpcSummarySchema>;
export type ActionRecord = z.infer<typeof ActionRecordSchema>;
export type WorldResponse = z.infer<typeof WorldResponseSchema>;
export type NpcDetailResponse = z.infer<typeof NpcDetailResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export type Decision = z.infer<typeof DecisionSchema>;
export type TickAction = z.infer<typeof TickActionSchema>;
export type TickResponse = z.infer<typeof TickResponseSchema>;
export type ChatRequest = z.infer<typeof ChatRequestSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
