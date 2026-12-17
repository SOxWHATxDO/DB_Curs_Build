/**
 * Бизнес-правила аккаунтов и сессии (§9.4).
 */
import bcrypt from 'bcryptjs';
import { AppError } from '../utils/AppError.js';
import { signSession } from '../utils/jwt.js';
import * as users from '../repositories/users.repository.js';

const BCRYPT_ROUNDS = 12;

/** 23505 по имени индекса → понятная ошибка 409. */
function uniqueError(error, { login, email }) {
  if (error?.code !== '23505') return error;
  const constraint = String(error.constraint ?? '');
  if (constraint.includes('email')) {
    return new AppError(409, 'EMAIL_TAKEN', 'Этот e-mail уже зарегистрирован');
  }
  if (constraint.includes('login')) {
    return new AppError(409, 'LOGIN_TAKEN', 'Этот логин уже занят');
  }
  return new AppError(409, 'LOGIN_TAKEN', login ? 'Этот логин уже занят' : 'Такая запись уже существует');
}

/**
 * Регистрация: роль всегда `user`, пароль — bcrypt cost 12.
 * @returns {Promise<{ user: object, token: string }>}
 */
export async function register({ login, email, password }) {
  if (await users.loginExists(login)) {
    throw new AppError(409, 'LOGIN_TAKEN', 'Этот логин уже занят');
  }
  if (await users.emailExists(email)) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Этот e-mail уже зарегистрирован');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let row;
  try {
    row = await users.create({ login, email, passwordHash });
  } catch (error) {
    throw uniqueError(error, { login, email });
  }

  const token = await signSession(row.id);
  return { user: users.toUserDto(row), token };
}

/**
 * Вход по логину или e-mail. Ошибка одинаковая для «нет пользователя» и
 * «неверный пароль», чтобы не раскрывать существование аккаунта.
 */
export async function login({ login, password }) {
  const row = await users.findByLoginOrEmail(login);
  const passwordMatches = row ? await bcrypt.compare(password, row.password_hash) : false;

  if (!row || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Неверный логин или пароль');
  }

  const token = await signSession(row.id);
  return { user: users.toUserDto(row), token };
}

/** PATCH /api/users/me — e-mail и аватар. */
export async function updateProfile(userId, patch) {
  if (patch.email !== undefined && (await users.emailExists(patch.email, userId))) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Этот e-mail уже зарегистрирован');
  }

  const row = await users.updateProfile(userId, patch);
  if (!row) throw AppError.unauthorized('Пользователь не найден');
  return users.toUserDto(row);
}

/** Смена пароля требует текущий пароль (неверный — 422 по полю currentPassword). */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const row = await users.findById(userId);
  if (!row) throw AppError.unauthorized('Пользователь не найден');

  const matches = await bcrypt.compare(currentPassword, row.password_hash);
  if (!matches) {
    throw AppError.validation({ currentPassword: 'Неверный текущий пароль' });
  }

  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await users.updatePassword(userId, hash);
}

export default { register, login, updateProfile, changePassword };
