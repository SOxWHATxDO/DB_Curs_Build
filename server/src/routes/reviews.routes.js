/**
 * Отзывы: создание, редактирование и удаление автором.
 */
import { Router } from 'express';
import * as controller from '../controllers/reviews.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { reviewCreateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { reviewCreateSchema, reviewUpdateSchema } from '../validators/review.schema.js';

const router = Router();

router.post(
  '/games/:id/reviews',
  requireAuth,
  reviewCreateLimiter,
  validate(reviewCreateSchema),
  controller.create,
);
router.patch('/reviews/:id', requireAuth, validate(reviewUpdateSchema), controller.update);
router.delete('/reviews/:id', requireAuth, controller.remove);

export default router;
