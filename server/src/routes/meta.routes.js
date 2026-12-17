/**
 * Фильтры каталога.
 */
import { Router } from 'express';
import * as metaController from '../controllers/meta.controller.js';

const router = Router();

router.get('/meta/filters', metaController.filters);

export default router;
