/**
 * HTTP-слой аутентификации: cookie ставится/очищается только здесь.
 */
import {
  SESSION_COOKIE,
  clearSessionCookieOptions,
  sessionCookieOptions,
} from '../utils/jwt.js';
import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  const { user, token } = await authService.register(req.body);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  res.set('Cache-Control', 'no-store');
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { user, token } = await authService.login(req.body);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ user });
}

export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions());
  res.set('Cache-Control', 'no-store');
  res.status(204).end();
}

export function me(req, res) {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ user: req.user });
}

export default { register, login, logout, me };
