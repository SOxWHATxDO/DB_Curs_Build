/**
 * /api/users
 */
import { Router } from 'express';
import * as controller from '../controllers/users.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { passwordChangeSchema, profileUpdateSchema } from '../validators/auth.schema.js';

const router = Router();

router.patch('/me', requireAuth, validate(profileUpdateSchema), controller.updateProfile);
router.patch(
  '/me/password',
  requireAuth,
  validate(passwordChangeSchema),
  controller.changePassword,
);
router.get('/me/reviews', requireAuth, controller.myReviews);

export default router;
