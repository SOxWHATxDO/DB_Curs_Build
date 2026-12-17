/**
 * Простая CSRF-защита: любая мутация (POST/PATCH/DELETE) обязана прийти
 * с заголовком `X-Requested-With: XMLHttpRequest`. Исключений нет.
 */
import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const header = req.get('x-requested-with');
  if (String(header ?? '').trim().toLowerCase() === 'xmlhttprequest') {
    return next();
  }

  return next(
    AppError.forbidden('Запрос отклонён: отсутствует заголовок X-Requested-With'),
  );
}

export default csrf;
