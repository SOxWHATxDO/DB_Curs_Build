/**
 * Модерация: доступ модератору и администратору.
 */
import { Router } from 'express';
import * as controller from '../controllers/moderation.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { moderationReasonSchema } from '../validators/moderation.schema.js';

const router = Router();

router.use(requireAuth, roles('moderator'));

router.get('/reviews', controller.list);
router.post(
  '/reviews/:id/hide',
  validate(moderationReasonSchema),
  controller.hide,
);
router.post('/reviews/:id/restore', controller.restore);

export default router;
