/**
 * Регистрация публичных маршрутов API: /api/*.
 * Слои: route → controller → service → repository.
 */
import { Router } from 'express';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import gamesRoutes from './games.routes.js';
import reviewsRoutes from './reviews.routes.js';
import moderationRoutes from './moderation.routes.js';
import adminRoutes from './admin.routes.js';
import metaRoutes from './meta.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/moderation', moderationRoutes);
router.use('/admin', adminRoutes);
// Публичные маршруты и отзывы живут в корне /api (пути заданы внутри).
router.use('/', reviewsRoutes);
router.use('/', gamesRoutes);
router.use('/', metaRoutes);

export default router;
