/**
 * Публичные GET каталога, главной, топа, хронологии, компаний и подсказок.
 */
import { Router } from 'express';
import * as controller from '../controllers/games.controller.js';

const router = Router();

router.get('/home', controller.home);
router.get('/games', controller.list);
router.get('/games/:key', controller.detail);
router.get('/games/:key/reviews', controller.reviews);
router.get('/games/:key/similar', controller.similar);
router.get('/top', controller.top);
router.get('/releases', controller.releases);
router.get('/developers/:id', controller.developer);
router.get('/publishers/:id', controller.publisher);
router.get('/search/suggest', controller.suggest);

export default router;
