/**
 * Аутентификация: читает httpOnly cookie, проверяет JWT и подгружает
 * пользователя из БД. Роль из токена не используется — только из БД.
 */
import { AppError } from '../utils/AppError.js';
import { SESSION_COOKIE, verifySession } from '../utils/jwt.js';
import { findById, toUserDto } from '../repositories/users.repository.js';

/** Мягкая проверка: гость получает req.user = null, запрос продолжается. */
export async function loadUser(req, res, next) {
  try {
    req.user = null;
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return next();

    const userId = await verifySession(token);
    if (!userId) return next();

    const row = await findById(userId);
    if (row) req.user = toUserDto(row);
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Жёсткая проверка для защищённых маршрутов. */
export function requireAuth(req, res, next) {
  if (!req.user) return next(AppError.unauthorized());
  return next();
}

export default { loadUser, requireAuth };
