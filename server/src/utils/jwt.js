/**
 * Сессия: JWT HS256 в httpOnly cookie `nv_session`, срок 7 дней.
 * В токене только `sub` (id пользователя) — роль всегда читается из БД.
 */
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'nv_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_MAX_AGE_MS = SESSION_TTL_SECONDS * 1000;

const secret = new TextEncoder().encode(env.JWT_SECRET);

/**
 * @param {number} userId
 * @returns {Promise<string>}
 */
export function signSession(userId) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
}

/**
 * Проверяет подпись и срок; при любой проблеме возвращает null.
 * @param {string} token
 * @returns {Promise<number | null>}
 */
export async function verifySession(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}

/** Параметры cookie сессии. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  };
}

/** Параметры для очистки cookie (должны совпадать с установкой). */
export function clearSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
  };
}
