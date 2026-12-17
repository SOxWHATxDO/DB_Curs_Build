/**
 * Схемы отзывов (§9.2, §9.5).
 */
import { z } from 'zod';
import { MESSAGES } from './common.js';

export const reviewCreateSchema = z.object({
  rating: z.coerce
    .number({ required_error: MESSAGES.rating, invalid_type_error: MESSAGES.rating })
    .int(MESSAGES.rating)
    .min(1, MESSAGES.rating)
    .max(5, MESSAGES.rating),
  text: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: MESSAGES.reviewText, invalid_type_error: MESSAGES.reviewText })
      .min(12, MESSAGES.reviewText)
      .max(1000, MESSAGES.reviewText),
  ),
});

export const reviewUpdateSchema = z
  .object({
    rating: z
      .coerce.number({ invalid_type_error: MESSAGES.rating })
      .int(MESSAGES.rating)
      .min(1, MESSAGES.rating)
      .max(5, MESSAGES.rating)
      .optional(),
    text: z.preprocess(
      (value) => (typeof value === 'string' ? value.trim() : value),
      z
        .string({ invalid_type_error: MESSAGES.reviewText })
        .min(12, MESSAGES.reviewText)
        .max(1000, MESSAGES.reviewText),
    ).optional(),
  })
  .refine((data) => data.rating !== undefined || data.text !== undefined, {
    path: ['rating'],
    message: 'Измените оценку или текст отзыва',
  });
