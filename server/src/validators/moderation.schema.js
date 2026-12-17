/**
 * Схемы модерации (§4.8, §9.3).
 */
import { z } from 'zod';
import { MESSAGES } from './common.js';

export const moderationReasonSchema = z.object({
  reason: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: MESSAGES.reason, invalid_type_error: MESSAGES.reason })
      .min(3, MESSAGES.reason)
      .max(300, MESSAGES.reason),
  ),
});

export const moderationListQuerySchema = z.object({
  status: z.enum(['published', 'hidden', 'all']).optional(),
  q: z.string().trim().max(80).optional(),
});
