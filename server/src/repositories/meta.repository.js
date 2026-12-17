/**
 * SQL для справочников: жанры, платформы, разработчики, издатели,
 * фильтры каталога и счётчики админки.
 */
import { query } from '../db/pool.js';

const run = (client, text, params) => (client ? client.query(text, params) : query(text, params));

/** Экранирование LIKE-шаблона (пользовательская строка остаётся параметром). */
function likePattern(value) {
  return `%${String(value).replace(/[\\%_]/g, '\\$&')}%`;
}

// ---------------------------------------------------------------------------
//  Публичные справочники
// ---------------------------------------------------------------------------

export async function genresWithCount(limit = null) {
  const params = [];
  let limitSql = '';
  if (limit) {
    params.push(limit);
    limitSql = `LIMIT $${params.length}`;
  }
  const { rows } = await run(
    null,
    `SELECT ge.id, ge.name, count(DISTINCT gg.game_id)::int AS games_count
       FROM genres ge
       LEFT JOIN game_genres gg ON gg.genre_id = ge.id
      GROUP BY ge.id
      ORDER BY games_count DESC, lower(ge.name) ASC
      ${limitSql}`,
    params,
  );
  return rows.map((row) => ({ id: row.id, name: row.name, gamesCount: row.games_count }));
}

export async function platformsWithCount() {
  const { rows } = await run(
    null,
    `SELECT pl.id, pl.name, count(DISTINCT gp.game_id)::int AS games_count
       FROM platforms pl
       LEFT JOIN game_platforms gp ON gp.platform_id = pl.id
      GROUP BY pl.id
      ORDER BY games_count DESC, lower(pl.name) ASC`,
  );
  return rows.map((row) => ({ id: row.id, name: row.name, gamesCount: row.games_count }));
}

/** Диапазон годов выпуска по всей таблице games. */
export async function releaseYears() {
  const { rows } = await run(
    null,
    `SELECT min(EXTRACT(YEAR FROM release_date)::int) AS min_year,
            max(EXTRACT(YEAR FROM release_date)::int) AS max_year
       FROM games`,
  );
  return { min: rows[0].min_year, max: rows[0].max_year };
}

export async function developersList() {
  const { rows } = await run(
    null,
    `SELECT id, name FROM developers ORDER BY lower(name) ASC`,
  );
  return rows.map((row) => ({ id: row.id, name: row.name }));
}

export async function publishersList() {
  const { rows } = await run(
    null,
    `SELECT id, name FROM publishers ORDER BY lower(name) ASC`,
  );
  return rows.map((row) => ({ id: row.id, name: row.name }));
}

export async function filters() {
  const [genres, platforms, years, developers, publishers] = await Promise.all([
    genresWithCount(),
    platformsWithCount(),
    releaseYears(),
    developersList(),
    publishersList(),
  ]);
  return { genres, platforms, years, developers, publishers };
}

// ---------------------------------------------------------------------------
//  Компании (страницы /developer/:id и /publisher/:id)
// ---------------------------------------------------------------------------

export async function findDeveloper(id) {
  const { rows } = await run(
    null,
    `SELECT d.id, d.name, d.country, d.website,
            count(g.id)::int AS games_count,
            COALESCE(round(avg(g.rating)::numeric, 1), 0)::float8 AS avg_rating
       FROM developers d
       LEFT JOIN games g ON g.developer_id = d.id
      WHERE d.id = $1
      GROUP BY d.id, d.name, d.country, d.website`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findPublisher(id) {
  const { rows } = await run(
    null,
    `SELECT p.id, p.name, p.country, p.website,
            count(g.id)::int AS games_count,
            COALESCE(round(avg(g.rating)::numeric, 1), 0)::float8 AS avg_rating
       FROM publishers p
       LEFT JOIN games g ON g.publisher_id = p.id
      WHERE p.id = $1
      GROUP BY p.id, p.name, p.country, p.website`,
    [id],
  );
  return rows[0] ?? null;
}

export function toCompanyDto(row) {
  return {
    id: row.id,
    name: row.name,
    country: row.country ?? null,
    website: row.website ?? null,
    gamesCount: row.games_count,
    avgRating: row.avg_rating,
  };
}

// ---------------------------------------------------------------------------
//  Админка: жанры
// ---------------------------------------------------------------------------

const GENRE_SORTS = {
  name: 'lower(ge.name) ASC',
  games: 'games_count DESC, lower(ge.name) ASC',
};

export async function listGenresAdmin({ q, page, perPage, offset, sort }) {
  const conditions = [];
  const params = [];
  if (q) {
    params.push(likePattern(q));
    conditions.push(`lower(ge.name) LIKE lower($${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = GENRE_SORTS[sort] ?? GENRE_SORTS.name;

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total FROM genres ge ${where}`,
    params,
  );

  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const { rows } = await run(
    null,
    `SELECT ge.id, ge.name, ge.description,
            count(gg.game_id)::int AS games_count
       FROM genres ge
       LEFT JOIN game_genres gg ON gg.genre_id = ge.id
       ${where}
      GROUP BY ge.id
      ORDER BY ${orderBy}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    [...params, perPage, offset],
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description ?? null,
      gamesCount: row.games_count,
    })),
    total: countResult.rows[0].total,
    page,
    perPage,
  };
}

export function toGenreDto(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    gamesCount: row.games_count,
  };
}

export async function findGenre(id, client = null) {
  const { rows } = await run(
    client,
    `SELECT ge.id, ge.name, ge.description,
            (SELECT count(*)::int FROM game_genres gg WHERE gg.genre_id = ge.id) AS games_count
       FROM genres ge WHERE ge.id = $1`,
    [id],
  );
  return rows[0] ? toGenreDto(rows[0]) : null;
}

export async function createGenre({ name, description }, client = null) {
  const { rows } = await run(
    client,
    `INSERT INTO genres (name, description) VALUES ($1, $2)
     RETURNING id, name, description`,
    [name, description ?? null],
  );
  return { ...rows[0], games_count: 0 };
}

export async function updateGenre(id, patch, client = null) {
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (patch.name !== undefined) sets.push(`name = ${add(patch.name)}`);
  if (patch.description !== undefined) sets.push(`description = ${add(patch.description)}`);
  if (sets.length === 0) return findGenre(id, client);

  const idParam = add(id);
  const { rows } = await run(
    client,
    `UPDATE genres SET ${sets.join(', ')} WHERE id = ${idParam}
     RETURNING id, name, description`,
    params,
  );
  return rows[0] ?? null;
}

export async function deleteGenre(id, client = null) {
  const { rowCount } = await run(client, `DELETE FROM genres WHERE id = $1`, [id]);
  return rowCount > 0;
}

export async function countGenreGames(id, client = null) {
  const { rows } = await run(
    client,
    `SELECT count(*)::int AS count FROM game_genres WHERE genre_id = $1`,
    [id],
  );
  return rows[0].count;
}

// ---------------------------------------------------------------------------
//  Админка: платформы
// ---------------------------------------------------------------------------

const PLATFORM_SORTS = {
  name: 'lower(pl.name) ASC',
  games: 'games_count DESC, lower(pl.name) ASC',
};

export async function listPlatformsAdmin({ q, page, perPage, offset, sort }) {
  const conditions = [];
  const params = [];
  if (q) {
    params.push(likePattern(q));
    conditions.push(`lower(pl.name) LIKE lower($${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = PLATFORM_SORTS[sort] ?? PLATFORM_SORTS.name;

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total FROM platforms pl ${where}`,
    params,
  );

  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const { rows } = await run(
    null,
    `SELECT pl.id, pl.name, pl.manufacturer,
            count(gp.game_id)::int AS games_count
       FROM platforms pl
       LEFT JOIN game_platforms gp ON gp.platform_id = pl.id
       ${where}
      GROUP BY pl.id
      ORDER BY ${orderBy}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    [...params, perPage, offset],
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      manufacturer: row.manufacturer ?? null,
      gamesCount: row.games_count,
    })),
    total: countResult.rows[0].total,
    page,
    perPage,
  };
}

export function toPlatformDto(row) {
  return {
    id: row.id,
    name: row.name,
    manufacturer: row.manufacturer ?? null,
    gamesCount: row.games_count,
  };
}

export async function findPlatform(id, client = null) {
  const { rows } = await run(
    client,
    `SELECT pl.id, pl.name, pl.manufacturer,
            (SELECT count(*)::int FROM game_platforms gp WHERE gp.platform_id = pl.id) AS games_count
       FROM platforms pl WHERE pl.id = $1`,
    [id],
  );
  return rows[0] ? toPlatformDto(rows[0]) : null;
}

export async function createPlatform({ name, manufacturer }, client = null) {
  const { rows } = await run(
    client,
    `INSERT INTO platforms (name, manufacturer) VALUES ($1, $2)
     RETURNING id, name, manufacturer`,
    [name, manufacturer ?? null],
  );
  return { ...rows[0], games_count: 0 };
}

export async function updatePlatform(id, patch, client = null) {
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (patch.name !== undefined) sets.push(`name = ${add(patch.name)}`);
  if (patch.manufacturer !== undefined) sets.push(`manufacturer = ${add(patch.manufacturer)}`);
  if (sets.length === 0) return findPlatform(id, client);

  const idParam = add(id);
  const { rows } = await run(
    client,
    `UPDATE platforms SET ${sets.join(', ')} WHERE id = ${idParam}
     RETURNING id, name, manufacturer`,
    params,
  );
  return rows[0] ?? null;
}

export async function deletePlatform(id, client = null) {
  const { rowCount } = await run(client, `DELETE FROM platforms WHERE id = $1`, [id]);
  return rowCount > 0;
}

export async function countPlatformGames(id, client = null) {
  const { rows } = await run(
    client,
    `SELECT count(*)::int AS count FROM game_platforms WHERE platform_id = $1`,
    [id],
  );
  return rows[0].count;
}

// ---------------------------------------------------------------------------
//  Админка: разработчики и издатели
// ---------------------------------------------------------------------------

function companyTableConfig(kind) {
  if (kind === 'developer') {
    return {
      table: 'developers',
      gameColumn: 'developer_id',
      alias: 'd',
    };
  }
  if (kind === 'publisher') {
    return {
      table: 'publishers',
      gameColumn: 'publisher_id',
      alias: 'p',
    };
  }
  throw new Error(`Неизвестный тип компании: ${kind}`);
}

const COMPANY_SORTS = {
  name: (alias) => `lower(${alias}.name) ASC`,
  games: (alias) => `games_count DESC, lower(${alias}.name) ASC`,
};

export async function listCompaniesAdmin(kind, { q, page, perPage, offset, sort }) {
  const { table, gameColumn, alias } = companyTableConfig(kind);
  const conditions = [];
  const params = [];
  if (q) {
    params.push(likePattern(q));
    conditions.push(`lower(${alias}.name) LIKE lower($${params.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = (COMPANY_SORTS[sort] ?? COMPANY_SORTS.name)(alias);

  const countResult = await run(
    null,
    `SELECT count(*)::int AS total FROM ${table} ${alias} ${where}`,
    params,
  );

  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const { rows } = await run(
    null,
    `SELECT ${alias}.id, ${alias}.name, ${alias}.country, ${alias}.website,
            count(g.id)::int AS games_count
       FROM ${table} ${alias}
       LEFT JOIN games g ON g.${gameColumn} = ${alias}.id
       ${where}
      GROUP BY ${alias}.id
      ORDER BY ${orderBy}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    [...params, perPage, offset],
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      country: row.country ?? null,
      website: row.website ?? null,
      gamesCount: row.games_count,
    })),
    total: countResult.rows[0].total,
    page,
    perPage,
  };
}

export async function findCompanyAdmin(kind, id, client = null) {
  const { table, gameColumn, alias } = companyTableConfig(kind);
  const { rows } = await run(
    client,
    `SELECT ${alias}.id, ${alias}.name, ${alias}.country, ${alias}.website,
            count(g.id)::int AS games_count
       FROM ${table} ${alias}
       LEFT JOIN games g ON g.${gameColumn} = ${alias}.id
      WHERE ${alias}.id = $1
      GROUP BY ${alias}.id`,
    [id],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    name: rows[0].name,
    country: rows[0].country ?? null,
    website: rows[0].website ?? null,
    gamesCount: rows[0].games_count,
  };
}

export async function createCompany(kind, { name, country, website }, client = null) {
  const { table } = companyTableConfig(kind);
  const { rows } = await run(
    client,
    `INSERT INTO ${table} (name, country, website) VALUES ($1, $2, $3)
     RETURNING id, name, country, website`,
    [name, country ?? null, website ?? null],
  );
  return { ...rows[0], games_count: 0 };
}

export async function updateCompany(kind, id, patch, client = null) {
  const { table } = companyTableConfig(kind);
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (patch.name !== undefined) sets.push(`name = ${add(patch.name)}`);
  if (patch.country !== undefined) sets.push(`country = ${add(patch.country)}`);
  if (patch.website !== undefined) sets.push(`website = ${add(patch.website)}`);
  if (sets.length === 0) return findCompanyAdmin(kind, id, client);

  const idParam = add(id);
  const { rows } = await run(
    client,
    `UPDATE ${table} SET ${sets.join(', ')} WHERE id = ${idParam}
     RETURNING id, name, country, website`,
    params,
  );
  return rows[0] ?? null;
}

export async function deleteCompany(kind, id, client = null) {
  const { table } = companyTableConfig(kind);
  const { rowCount } = await run(client, `DELETE FROM ${table} WHERE id = $1`, [id]);
  return rowCount > 0;
}

export async function countCompanyGames(kind, id, client = null) {
  const { table, gameColumn, alias } = companyTableConfig(kind);
  const { rows } = await run(
    client,
    `SELECT count(*)::int AS count
       FROM games g
       JOIN ${table} ${alias} ON ${alias}.id = g.${gameColumn}
      WHERE g.${gameColumn} = $1`,
    [id],
  );
  return rows[0].count;
}

// ---------------------------------------------------------------------------
//  Счётчики админки
// ---------------------------------------------------------------------------

export async function adminSummary() {
  const { rows } = await run(
    null,
    `SELECT
       (SELECT count(*)::int FROM games) AS games,
       (SELECT count(*)::int FROM genres) AS genres,
       (SELECT count(*)::int FROM platforms) AS platforms,
       (SELECT count(*)::int FROM developers) AS developers,
       (SELECT count(*)::int FROM publishers) AS publishers,
       (SELECT count(*)::int FROM users) AS users,
       (SELECT count(*)::int FROM reviews) AS reviews,
       (SELECT count(*)::int FROM reviews WHERE status = 'hidden') AS hidden_reviews`,
  );
  const row = rows[0];
  return {
    games: row.games,
    genres: row.genres,
    platforms: row.platforms,
    developers: row.developers,
    publishers: row.publishers,
    users: row.users,
    reviews: row.reviews,
    hiddenReviews: row.hidden_reviews,
  };
}

export default {
  filters,
  genresWithCount,
  platformsWithCount,
  releaseYears,
  developersList,
  publishersList,
  findDeveloper,
  findPublisher,
  toCompanyDto,
  adminSummary,
};
