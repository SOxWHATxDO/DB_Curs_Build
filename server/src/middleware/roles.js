/**
 * Проверка ролей. `roles('moderator')` пропускает и администратора.
 */
import { AppError } from '../utils/AppError.js';

export function roles(...allowed) {
  return (req, res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    // Администратор наследует права модератора и админки.
    if (req.user.role !== 'admin' && !allowed.includes(req.user.role)) {
      return next(AppError.forbidden());
    }
    return next();
  };
}

export default roles;
