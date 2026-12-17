/**
 * 404 для API — JSON { error: { code: 'NOT_FOUND', message } }.
 * Для не-API путей в production сработает history fallback (см. app.js),
 * поэтому сюда доходят только реально отсутствующие маршруты.
 */
import { AppError } from '../utils/AppError.js';

export function notFound(req, res, next) {
  next(AppError.notFound('Страница не найдена'));
}

export default notFound;
