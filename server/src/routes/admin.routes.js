/**
 * Админка: только role=admin.
 */
import { Router } from 'express';
import * as controller from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { validate } from '../middleware/validate.js';
import { gameCreateSchema, gameUpdateSchema } from '../validators/game.schema.js';
import {
  companyCreateSchema,
  companyUpdateSchema,
  genreCreateSchema,
  genreUpdateSchema,
  platformCreateSchema,
  platformUpdateSchema,
  userRoleSchema,
} from '../validators/admin.schema.js';

const router = Router();

router.use(requireAuth, roles('admin'));

router.get('/summary', controller.summary);

// --- игры -----------------------------------------------------------------
router.get('/games', controller.listGames);
router.post('/games', validate(gameCreateSchema), controller.createGame);
router.get('/games/:id', controller.getGame);
router.patch('/games/:id', validate(gameUpdateSchema), controller.updateGame);
router.delete('/games/:id', controller.deleteGame);

// --- жанры ----------------------------------------------------------------
router.get('/genres', controller.listGenres);
router.post('/genres', validate(genreCreateSchema), controller.createGenre);
router.get('/genres/:id', controller.getGenre);
router.patch('/genres/:id', validate(genreUpdateSchema), controller.updateGenre);
router.delete('/genres/:id', controller.deleteGenre);

// --- платформы ------------------------------------------------------------
router.get('/platforms', controller.listPlatforms);
router.post('/platforms', validate(platformCreateSchema), controller.createPlatform);
router.get('/platforms/:id', controller.getPlatform);
router.patch('/platforms/:id', validate(platformUpdateSchema), controller.updatePlatform);
router.delete('/platforms/:id', controller.deletePlatform);

// --- разработчики и издатели ---------------------------------------------
const developers = controller.companyHandlers('developer');
router.get('/developers', developers.list);
router.post('/developers', validate(companyCreateSchema), developers.create);
router.get('/developers/:id', developers.get);
router.patch('/developers/:id', validate(companyUpdateSchema), developers.update);
router.delete('/developers/:id', developers.remove);

const publishers = controller.companyHandlers('publisher');
router.get('/publishers', publishers.list);
router.post('/publishers', validate(companyCreateSchema), publishers.create);
router.get('/publishers/:id', publishers.get);
router.patch('/publishers/:id', validate(companyUpdateSchema), publishers.update);
router.delete('/publishers/:id', publishers.remove);

// --- пользователи ---------------------------------------------------------
router.get('/users', controller.listUsers);
router.patch('/users/:id/role', validate(userRoleSchema), controller.setUserRole);
router.delete('/users/:id', controller.deleteUser);

export default router;
