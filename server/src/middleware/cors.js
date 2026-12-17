/**
 * CORS только для своего origin (в production клиент и API — один origin).
 * В dev Vite проксирует /api сам, но заголовки не мешают.
 */
import { env } from '../config/env.js';

export function cors(req, res, next) {
  const origin = req.get('origin');

  if (origin && origin === env.CLIENT_ORIGIN) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export default cors;
