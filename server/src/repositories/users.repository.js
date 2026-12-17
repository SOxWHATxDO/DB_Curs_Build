/**
 * SQL для таблицы users. Только параметры $1, $2, ... — без конкатенации
 * пользовательских строк.
 */
import { query } from '../db/pool.js';

const run = (client, text, params) => (client ? client.query(text, params) : query(text, params));

const USER_COLUMNS = `u.id, u.login, u.email, u.role, u.avatar, u.created_at`;

/** DTO `User` из §8.4. Пароль и хэш наружу не попадают никогда. */
export function toUserDto(row) {
  return {
    id: row.id,
    login: row.login,
    email: row.email,
    role: row.role,
    avatar: row.avatar ?? null,
    registeredAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
  };
}

/** Пользователь вместе с password_hash — только для проверки пароля. */
export function toAuthUser(row) {
  return {
    ...toUserDto(row),
    passwordHash: row.password_hash,
  };
}

export async function findById(id, client = null) {
  const { rows } = await run(
    client,
    `SELECT ${USER_COLUMNS}, u.password_hash FROM users u WHERE u.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

/** Вход по логину ИЛИ e-mail без учёта регистра. */
export async function findByLoginOrEmail(identifier, client = null) {
  const { rows } = await run(
    client,
    `SELECT ${USER_COLUMNS}, u.password_hash
       FROM users u
      WHERE lower(u.login) = lower($1) OR lower(u.email) = lower($1)
      LIMIT 1`,
    [identifier],
  );
  return rows[0] ?? null;
}

export async function loginExists(login, client = null) {
  const { rows } = await run(
    client,
    `SELECT 1 FROM users WHERE lower(login) = lower($1) LIMIT 1`,
    [login],
  );
  return rows.length > 0;
}

export async function emailExists(email, excludeId = null, client = null) {
  const { rows } = await run(
    client,
    `SELECT 1 FROM users
      WHERE lower(email) = lower($1)
        AND ($2::int IS NULL OR id <> $2)
      LIMIT 1`,
    [email, excludeId],
  );
  return rows.length > 0;
}

/** Регистрация всегда создаёт role='user'. */
export async function create({ login, email, passwordHash }, client = null) {
  const { rows } = await run(
    client,
    `INSERT INTO users (login, email, password_hash, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, login, email, role, avatar, created_at`,
    [login, email, passwordHash],
  );
  return rows[0];
}

/**
 * Частичное обновление профиля: меняются только переданные ключи.
 * @param {number} id
 * @param {{ email?: string, avatar?: string | null }} patch
 */
export async function updateProfile(id, patch, client = null) {
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (patch.email !== undefined) sets.push(`email = ${add(patch.email)}`);
  if (patch.avatar !== undefined) sets.push(`avatar = ${add(patch.avatar)}`);

  if (sets.length === 0) {
    const { rows } = await run(
      client,
      `SELECT ${USER_COLUMNS} FROM users u WHERE u.id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  const idPlaceholder = add(id);
  const { rows } = await run(
    client,
    `UPDATE users SET ${sets.join(', ')} WHERE id = ${idPlaceholder}
     RETURNING id, login, email, role, avatar, created_at`,
    params,
  );
  return rows[0] ?? null;
}

export async function updatePassword(id, passwordHash, client = null) {
  const { rowCount } = await run(
    client,
    `UPDATE users SET password_hash = $2 WHERE id = $1`,
    [id, passwordHash],
  );
  return rowCount > 0;
}

/** Сколько администраторов в системе — защита «последнего админа». */
export async function countAdmins(client = null) {
  const { rows } = await run(
    client,
    `SELECT count(*)::int AS count FROM users WHERE role = 'admin'`,
  );
  return rows[0].count;
}

export async function setRole(id, role, client = null) {
  const { rows } = await run(
    client,
    `UPDATE users SET role = $2 WHERE id = $1
     RETURNING id, login, email, role, avatar, created_at`,
    [id, role],
  );
  return rows[0] ?? null;
}

export async function remove(id, client = null) {
  const { rowCount } = await run(client, `DELETE FROM users WHERE id = $1`, [id]);
  return rowCount > 0;
}

const USER_SORTS = {
  login: 'lower(u.login) ASC',
  registeredAt: 'u.created_at DESC, u.id DESC',
  reviews: 'reviews_count DESC, lower(u.login) ASC',
  role: 'u.role ASC, lower(u.login) ASC',
};

/**
 * Список пользователей для админки.
 * @param {{ q: string | null, role: string | null, page: number, perPage: number, offset: number, sort: string }} options
 */
export async function listForAdmin({ q, role, page, perPage, offset, sort }) {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (q) {
    const pattern = add(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    conditions.push(`(lower(u.login) LIKE lower(${pattern}) OR lower(u.email) LIKE lower(${pattern}))`);
  }
  if (role) conditions.push(`u.role = ${add(role)}`);

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = USER_SORTS[sort] ?? USER_SORTS.registeredAt;

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total FROM users u ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const limitParam = add(perPage);
  const offsetParam = add(offset);

  const { rows } = await run(
    null,
    `SELECT ${USER_COLUMNS},
            (SELECT count(*)::int FROM reviews r WHERE r.user_id = u.id) AS reviews_count
       FROM users u
       ${where}
      ORDER BY ${orderBy}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    params,
  );

  return {
    items: rows.map((row) => ({
      ...toUserDto(row),
      reviewsCount: row.reviews_count,
    })),
    total,
    page,
    perPage,
  };
}

export default {
  findById,
  findByLoginOrEmail,
  loginExists,
  emailExists,
  create,
  updateProfile,
  updatePassword,
  countAdmins,
  setRole,
  remove,
  listForAdmin,
  toUserDto,
  toAuthUser,
};
