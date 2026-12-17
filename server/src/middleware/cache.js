/**
 * Cache-Control по контракту §8.1:
 *  • публичные GET — public, max-age=60;
 *  • ответы с сессией — no-store;
 *  • мутации — no-store.
 */
export function cacheHeaders(req, res, next) {
  if (req.method !== 'GET') {
    res.set('Cache-Control', 'no-store');
    return next();
  }

  if (req.user || req.path.startsWith('/auth')) {
    res.set('Cache-Control', 'private, no-store');
    return next();
  }

  // Гость и вошедший пользователь запрашивают один и тот же URL, поэтому
  // кэш обязан различать их по cookie: без Vary браузер мог отдать
  // закэшированный «гостевой» ответ уже авторизованному пользователю.
  res.set('Vary', 'Cookie');
  res.set('Cache-Control', 'public, max-age=60');
  return next();
}

export default cacheHeaders;
