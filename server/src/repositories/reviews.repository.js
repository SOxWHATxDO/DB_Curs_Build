/**
 * SQL для отзывов и модерации.
 *
 * games.rating пересчитывает триггер reviews_recalc_rating в той же
 * транзакции — здесь rating не обновляется вручную.
 */
import { query } from '../db/pool.js';

const run = (client, text, params) => (client ? client.query(text, params) : query(text, params));

const REVIEW_SELECT = `
  SELECT r.id, r.rating, r.text, r.status, r.published_at,
         r.moderation_reason, r.moderated_at,
         u.id AS author_id, u.login AS author_login, u.avatar AS author_avatar,
         g.id AS game_id, g.slug AS game_slug, g.title AS game_title,
         mb.id AS moderator_id, mb.login AS moderator_login
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    JOIN games g ON g.id = r.game_id
    LEFT JOIN users mb ON mb.id = r.moderated_by
`;

function iso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/**
 * DTO `Review` §8.4. `isOwn` и `canModerate` зависят от зрителя.
 * @param {object} row
 * @param {{ id: number, role: string } | null} viewer
 * @param {{ withModeration?: boolean }} [options]
 */
export function toReviewDto(row, viewer, options = {}) {
  const dto = {
    id: row.id,
    rating: row.rating,
    text: row.text,
    publishedAt: iso(row.published_at),
    status: row.status,
    author: {
      id: row.author_id,
      login: row.author_login,
      avatar: row.author_avatar ?? null,
    },
    game: {
      id: row.game_id,
      slug: row.game_slug,
      title: row.game_title,
    },
    isOwn: Boolean(viewer && viewer.id === row.author_id),
    canModerate: Boolean(viewer && (viewer.role === 'admin' || viewer.role === 'moderator')),
    moderationReason: row.moderation_reason ?? null,
  };

  if (options.withModeration) {
    dto.moderatedBy = row.moderator_id
      ? { id: row.moderator_id, login: row.moderator_login }
      : null;
    dto.moderatedAt = iso(row.moderated_at);
  }

  return dto;
}

export async function findById(id, viewer = null, client = null) {
  const { rows } = await run(
    client,
    `${REVIEW_SELECT} WHERE r.id = $1`,
    [id],
  );
  return rows[0] ? toReviewDto(rows[0], viewer) : null;
}

export async function findRowById(id, client = null) {
  const { rows } = await run(client, `${REVIEW_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function findByGameAndUser(gameId, userId, viewer = null, client = null) {
  const { rows } = await run(
    client,
    `${REVIEW_SELECT} WHERE r.game_id = $1 AND r.user_id = $2`,
    [gameId, userId],
  );
  return rows[0] ? toReviewDto(rows[0], viewer) : null;
}

/** Блокировка отзыва для проверки автора/статуса в транзакции. */
export async function lockReview(id, client) {
  const { rows } = await run(
    client,
    `SELECT id, game_id, user_id, status FROM reviews WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

export async function create({ gameId, userId, rating, text }, client) {
  const { rows } = await run(
    client,
    `INSERT INTO reviews (game_id, user_id, rating, text)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [gameId, userId, rating, text],
  );
  return rows[0].id;
}

const REVIEW_SORTS = {
  newest: 'r.published_at DESC, r.id DESC',
  oldest: 'r.published_at ASC, r.id ASC',
  highest: 'r.rating DESC, r.published_at DESC, r.id DESC',
  lowest: 'r.rating ASC, r.published_at DESC, r.id DESC',
};

/** Публичный список отзывов игры: только published. */
export async function listForGame(gameId, { sort, perPage, offset }, viewer = null) {
  const orderBy = REVIEW_SORTS[sort] ?? REVIEW_SORTS.newest;

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total FROM reviews WHERE game_id = $1 AND status = 'published'`,
    [gameId],
  );

  const { rows } = await run(
    null,
    `${REVIEW_SELECT}
      WHERE r.game_id = $1 AND r.status = 'published'
      ORDER BY ${orderBy}
      LIMIT $2 OFFSET $3`,
    [gameId, perPage, offset],
  );

  return {
    items: rows.map((row) => toReviewDto(row, viewer)),
    total: countResult.rows[0].total,
  };
}

/** Мои отзывы: и published, и hidden, с игрой и причиной модерации. */
export async function listForUser(userId) {
  const { rows } = await run(
    null,
    `SELECT r.id, r.rating, r.text, r.status, r.published_at, r.moderation_reason,
            g.id AS game_id, g.slug AS game_slug, g.title AS game_title,
            g.cover_url AS game_cover_url,
            EXTRACT(YEAR FROM g.release_date)::int AS game_year
       FROM reviews r
       JOIN games g ON g.id = r.game_id
      WHERE r.user_id = $1
      ORDER BY r.published_at DESC, r.id DESC`,
    [userId],
  );

  return rows.map((row) => ({
    id: row.id,
    rating: row.rating,
    text: row.text,
    status: row.status,
    publishedAt: iso(row.published_at),
    moderationReason: row.moderation_reason ?? null,
    game: {
      id: row.game_id,
      slug: row.game_slug,
      title: row.game_title,
      coverUrl: row.game_cover_url ?? null,
      year: row.game_year,
    },
  }));
}

/** Список для модерации: published | hidden | all, поиск по игре и автору. */
export async function listForModeration({ status, q, perPage, offset }, viewer) {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (status && status !== 'all') conditions.push(`r.status = ${add(status)}`);
  if (q) {
    const pattern = add(`%${String(q).replace(/[\\%_]/g, '\\$&')}%`);
    conditions.push(`(
      lower(g.title) LIKE lower(${pattern})
      OR lower(u.login) LIKE lower(${pattern})
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN games g ON g.id = r.game_id
       ${where}`,
    params,
  );

  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const { rows } = await run(
    null,
    `${REVIEW_SELECT}
      ${where}
      ORDER BY r.published_at DESC, r.id DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    [...params, perPage, offset],
  );

  return {
    items: rows.map((row) => toReviewDto(row, viewer, { withModeration: true })),
    total: countResult.rows[0].total,
  };
}

export async function update(id, patch, client) {
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (patch.rating !== undefined) sets.push(`rating = ${add(patch.rating)}`);
  if (patch.text !== undefined) sets.push(`text = ${add(patch.text)}`);
  if (sets.length === 0) return false;

  const idParam = add(id);
  const { rowCount } = await run(
    client,
    `UPDATE reviews SET ${sets.join(', ')} WHERE id = ${idParam}`,
    params,
  );
  return rowCount > 0;
}

export async function hide(id, { reason, moderatorId }, client) {
  const { rowCount } = await run(
    client,
    `UPDATE reviews
        SET status = 'hidden',
            moderation_reason = $2,
            moderated_by = $3,
            moderated_at = now()
      WHERE id = $1`,
    [id, reason, moderatorId],
  );
  return rowCount > 0;
}

export async function restore(id, client) {
  const { rowCount } = await run(
    client,
    `UPDATE reviews
        SET status = 'published',
            moderation_reason = NULL,
            moderated_by = NULL,
            moderated_at = NULL
      WHERE id = $1`,
    [id],
  );
  return rowCount > 0;
}

export async function remove(id, client = null) {
  const { rowCount } = await run(client, `DELETE FROM reviews WHERE id = $1`, [id]);
  return rowCount > 0;
}

export default {
  toReviewDto,
  findById,
  findRowById,
  findByGameAndUser,
  lockReview,
  create,
  listForGame,
  listForUser,
  listForModeration,
  update,
  hide,
  restore,
  remove,
};
