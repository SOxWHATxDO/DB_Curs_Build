/**
 * Точечные лимиты (§9.8):
 *  • вход и регистрация — 10 запросов в минуту с IP;
 *  • создание отзыва — 5 запросов в минуту с пользователя.
 * Ответ 429: { error: { code: 'RATE_LIMITED', message } }.
 */
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const WINDOW_MS = 60_000;

function rateLimited(req, res) {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Слишком много попыток. Попробуйте через минуту',
    },
  });
}

function baseOptions(limit, keyGenerator) {
  return {
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: rateLimited,
    keyGenerator,
  };
}

/** 10/мин с IP на login и register. */
export const authLimiter = rateLimit(
  baseOptions(10, (req) => ipKeyGenerator(req.ip)),
);

/** 5/мин с пользователя; гость (теоретически) считается по IP. */
export const reviewCreateLimiter = rateLimit(
  baseOptions(5, (req) =>
    req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip),
  ),
);

export default { authLimiter, reviewCreateLimiter };
