/**
 * SQL для игр: каталог, главная, карточка, похожие, топ, хронология,
 * страницы компаний и CRUD админки.
 *
 * Правила слоя:
 *  • только параметры $1, $2, ... — пользовательские строки никогда не
 *    подставляются в SQL;
 *  • ORDER BY собирается из белых списков (CATALOG_ORDER и т. п.);
 *  • имена таблиц в админских запросах берутся из фиксированных конфигураций.
 */
import { query } from '../db/pool.js';

const run = (client, text, params) => (client ? client.query(text, params) : query(text, params));

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

// ---------------------------------------------------------------------------
//  Общие фрагменты выборки карточки
// ---------------------------------------------------------------------------

const CARD_COLUMNS = `
  g.id,
  g.slug,
  g.title,
  g.release_year AS year,
  to_char(g.release_date, 'YYYY-MM-DD') AS release_date,
  g.cover_url,
  g.rating::float8 AS rating,
  g.reviews_count
`;

const GENRES_LATERAL = `
  LEFT JOIN LATERAL (
    SELECT json_agg(json_build_object('id', ge.id, 'name', ge.name) ORDER BY lower(ge.name)) AS genres
      FROM game_genres gg
      JOIN genres ge ON ge.id = gg.genre_id
     WHERE gg.game_id = g.id
  ) gj ON TRUE
`;

const CARD_GENRES = `COALESCE(gj.genres, '[]'::json) AS genres`;

const PLATFORMS_LATERAL = `
  LEFT JOIN LATERAL (
    SELECT json_agg(json_build_object('id', pl.id, 'name', pl.name) ORDER BY lower(pl.name)) AS platforms
      FROM game_platforms gp
      JOIN platforms pl ON pl.id = gp.platform_id
     WHERE gp.game_id = g.id
  ) gpl ON TRUE
`;

/** DTO `GameCard` §8.4. */
export function toGameCard(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    year: row.year,
    coverUrl: row.cover_url ?? null,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    genres: row.genres ?? [],
  };
}

function pickCardSql(where, params, orderBy, limit, offset) {
  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;
  return {
    text: `SELECT ${CARD_COLUMNS}, ${CARD_GENRES}
             FROM v_game_list g
             ${GENRES_LATERAL}
            WHERE ${where}
            ORDER BY ${orderBy}
            LIMIT ${limitParam} OFFSET ${offsetParam}`,
    values: [...params, limit, offset],
  };
}

async function selectCards({ where = 'TRUE', params = [], orderBy, limit, offset = 0 }) {
  const { text, values } = pickCardSql(where, params, orderBy, limit, offset);
  const { rows } = await query(text, values);
  return rows.map(toGameCard);
}

// ---------------------------------------------------------------------------
//  Каталог
// ---------------------------------------------------------------------------

const CATALOG_ORDER = {
  rating: 'g.rating DESC, g.reviews_count DESC, g.release_date DESC, lower(g.title) ASC',
  newest: 'g.release_date DESC, g.id DESC',
  title: `translate(lower(g.title), 'ё', 'е') ASC, g.id ASC`,
  reviews: 'g.reviews_count DESC, g.rating DESC, g.release_date DESC, lower(g.title) ASC',
};

/**
 * WHERE каталога: все условия — AND, значения — параметры.
 * @param {ReturnType<import('../utils/filters.js').parseCatalogFilters>} filters
 */
function buildCatalogWhere(filters) {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.genreId !== null && filters.genreId !== undefined) {
    const p = add(filters.genreId);
    conditions.push(
      `EXISTS (SELECT 1 FROM game_genres gg WHERE gg.game_id = g.id AND gg.genre_id = ${p})`,
    );
  }
  if (filters.platformId !== null && filters.platformId !== undefined) {
    const p = add(filters.platformId);
    conditions.push(
      `EXISTS (SELECT 1 FROM game_platforms gpl WHERE gpl.game_id = g.id AND gpl.platform_id = ${p})`,
    );
  }
  if (filters.yearFrom !== null && filters.yearFrom !== undefined) {
    conditions.push(`g.release_date >= make_date(${add(filters.yearFrom)}, 1, 1)`);
  }
  if (filters.yearTo !== null && filters.yearTo !== undefined) {
    conditions.push(`g.release_date <= make_date(${add(filters.yearTo)}, 12, 31)`);
  }
  if (filters.ratingMin !== null && filters.ratingMin !== undefined) {
    conditions.push(`g.rating >= ${add(filters.ratingMin)}`);
  }
  if (filters.developerId !== null && filters.developerId !== undefined) {
    conditions.push(`g.developer_id = ${add(filters.developerId)}`);
  }
  if (filters.publisherId !== null && filters.publisherId !== undefined) {
    conditions.push(`g.publisher_id = ${add(filters.publisherId)}`);
  }

  for (const token of filters.tokens ?? []) {
    const p = add(`%${escapeLike(token)}%`);
    conditions.push(`(
      translate(lower(g.title), 'ё', 'е') LIKE ${p} ESCAPE '\\'
      OR translate(lower(g.developer_name), 'ё', 'е') LIKE ${p} ESCAPE '\\'
      OR translate(lower(g.publisher_name), 'ё', 'е') LIKE ${p} ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM game_genres gg
          JOIN genres ge ON ge.id = gg.genre_id
         WHERE gg.game_id = g.id
           AND translate(lower(ge.name), 'ё', 'е') LIKE ${p} ESCAPE '\\'
      )
      OR EXISTS (
        SELECT 1 FROM game_platforms gp
          JOIN platforms pl ON pl.id = gp.platform_id
         WHERE gp.game_id = g.id
           AND translate(lower(pl.name), 'ё', 'е') LIKE ${p} ESCAPE '\\'
      )
    )`);
  }

  return { where: conditions.length ? conditions.join('\n AND ') : 'TRUE', params };
}

export async function listCatalog(filters, { perPage, offset }) {
  const { where, params } = buildCatalogWhere(filters);

  const countResult = await query(
    `SELECT count(*)::int AS total FROM v_game_list g WHERE ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const orderBy = CATALOG_ORDER[filters.sort] ?? CATALOG_ORDER.rating;
  const { text, values } = pickCardSql(where, params, orderBy, perPage, offset);
  const { rows } = await query(text, values);

  return { items: rows.map(toGameCard), total };
}

// ---------------------------------------------------------------------------
//  Главная
// ---------------------------------------------------------------------------

const FEATURED_COLUMNS = `
  ${CARD_COLUMNS},
  g.description,
  g.trailer_url,
  json_build_object('id', g.developer_id, 'name', g.developer_name) AS developer,
  ${CARD_GENRES},
  COALESCE(gpl.platforms, '[]'::json) AS platforms
`;

function toFeatured(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    year: row.year,
    coverUrl: row.cover_url ?? null,
    description: row.description ?? '',
    trailerUrl: row.trailer_url ?? null,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    developer: row.developer,
    genres: row.genres ?? [],
    platforms: row.platforms ?? [],
  };
}

async function selectFeatured({ released }) {
  const where = released ? 'g.release_date <= CURRENT_DATE' : 'TRUE';
  const orderBy = released
    ? 'g.rating DESC, g.reviews_count DESC, g.release_date DESC, lower(g.title) ASC'
    : 'g.release_date DESC, lower(g.title) ASC';
  const { rows } = await query(
    `SELECT ${FEATURED_COLUMNS}
       FROM v_game_list g
       ${GENRES_LATERAL}
       ${PLATFORMS_LATERAL}
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT 1`,
  );
  return rows[0] ? toFeatured(rows[0]) : null;
}

export async function home() {
  const releasedOrder =
    'g.rating DESC, g.reviews_count DESC, g.release_date DESC, lower(g.title) ASC';

  const [releasedFeatured, top, newest, discussed] = await Promise.all([
    selectFeatured({ released: true }),
    selectCards({
      where: 'g.release_date <= CURRENT_DATE',
      orderBy: releasedOrder,
      limit: 10,
    }),
    selectCards({
      where: 'g.release_date <= CURRENT_DATE',
      orderBy: 'g.release_date DESC, g.id DESC',
      limit: 4,
    }),
    selectCards({
      orderBy: 'g.reviews_count DESC, g.rating DESC, g.release_date DESC, lower(g.title) ASC',
      limit: 4,
    }),
  ]);

  const featured = releasedFeatured ?? (await selectFeatured({ released: false }));

  return { featured, top, new: newest, discussed };
}

// ---------------------------------------------------------------------------
//  Карточка игры
// ---------------------------------------------------------------------------

const DETAIL_COLUMNS = `
  ${CARD_COLUMNS},
  g.description,
  g.trailer_url,
  json_build_object(
    'id', g.developer_id,
    'name', g.developer_name,
    'country', d.country,
    'website', d.website
  ) AS developer,
  json_build_object(
    'id', g.publisher_id,
    'name', g.publisher_name,
    'country', p.country,
    'website', p.website
  ) AS publisher,
  ${CARD_GENRES},
  COALESCE(gpl.platforms, '[]'::json) AS platforms
`;

const DETAIL_FROM = `
  FROM v_game_list g
  JOIN developers d ON d.id = g.developer_id
  JOIN publishers p ON p.id = g.publisher_id
  ${GENRES_LATERAL}
  ${PLATFORMS_LATERAL}
`;

function toGameDetail(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    year: row.year,
    releaseDate: row.release_date,
    description: row.description ?? '',
    trailerUrl: row.trailer_url ?? null,
    coverUrl: row.cover_url ?? null,
    rating: row.rating,
    reviewsCount: row.reviews_count,
    developer: row.developer,
    publisher: row.publisher,
    genres: row.genres ?? [],
    platforms: row.platforms ?? [],
  };
}

function keyCondition(key) {
  const text = String(key ?? '');
  if (/^\d+$/.test(text)) {
    return { where: 'g.id = $1', value: Number(text) };
  }
  return { where: 'g.slug = $1', value: text };
}

/** Игра по slug или числовому id. */
export async function findGameByKey(key, client = null) {
  const { where, value } = keyCondition(key);
  const { rows } = await run(
    client,
    `SELECT ${DETAIL_COLUMNS} ${DETAIL_FROM} WHERE ${where} LIMIT 1`,
    [value],
  );
  return rows[0] ? toGameDetail(rows[0]) : null;
}

/** Строка games с блокировкой — для создания отзыва в транзакции. */
export async function lockGameByKey(key, client) {
  const { where, value } = keyCondition(key);
  const { rows } = await run(
    client,
    `SELECT id, slug, title FROM games WHERE ${where.replace('g.', '')} FOR UPDATE`,
    [value],
  );
  return rows[0] ?? null;
}

export async function getGameRating(gameId, client = null) {
  const { rows } = await run(
    client,
    `SELECT id, title, slug, rating::float8 AS rating, reviews_count
       FROM v_game_list WHERE id = $1`,
    [gameId],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    rating: rows[0].rating,
    reviewsCount: rows[0].reviews_count,
  };
}

export async function getRequirements(gameId, client = null) {
  const { rows } = await run(
    client,
    `SELECT kind, os, cpu, ram, gpu, disk FROM requirements WHERE game_id = $1 ORDER BY kind`,
    [gameId],
  );
  if (rows.length === 0) return null;

  const result = { minimum: null, recommended: null };
  for (const row of rows) {
    result[row.kind] = {
      os: row.os ?? null,
      cpu: row.cpu ?? null,
      ram: row.ram ?? null,
      gpu: row.gpu ?? null,
      disk: row.disk ?? null,
    };
  }
  return result;
}

/** Распределение опубликованных оценок 5→1 (нули при отсутствии отзывов). */
export async function getRatingDistribution(gameId, client = null) {
  const { rows } = await run(
    client,
    `SELECT rating, count(*)::int AS count
       FROM reviews
      WHERE game_id = $1 AND status = 'published'
      GROUP BY rating`,
    [gameId],
  );
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows) distribution[String(row.rating)] = row.count;
  return distribution;
}

// ---------------------------------------------------------------------------
//  Похожие, топ, хронология, компании, подсказки
// ---------------------------------------------------------------------------

const SIMILAR_SQL = `
  WITH shared AS (
    SELECT b.game_id, count(*)::int AS shared_genres
      FROM game_genres a
      JOIN game_genres b ON b.genre_id = a.genre_id AND b.game_id <> a.game_id
     WHERE a.game_id = $1
     GROUP BY b.game_id
  )
  SELECT ${CARD_COLUMNS}, ${CARD_GENRES}, s.shared_genres
    FROM shared s
    JOIN v_game_list g ON g.id = s.game_id
    ${GENRES_LATERAL}
   ORDER BY s.shared_genres DESC, g.rating DESC, g.reviews_count DESC, lower(g.title) ASC
   LIMIT 4
`;

export async function similarGames(gameId) {
  const { rows } = await query(SIMILAR_SQL, [gameId]);
  if (rows.length > 0) return rows.map(toGameCard);

  // Общих жанров нет — самые рейтинговые игры каталога, текущая исключена.
  return selectCards({
    where: 'g.id <> $1',
    params: [gameId],
    orderBy: 'g.rating DESC, g.reviews_count DESC, g.release_date DESC, lower(g.title) ASC',
    limit: 4,
  });
}

export async function topGames(genreId = null) {
  const params = [];
  let where = 'g.release_date <= CURRENT_DATE';
  if (genreId !== null && genreId !== undefined) {
    params.push(genreId);
    where += ` AND EXISTS (
      SELECT 1 FROM game_genres gg WHERE gg.game_id = g.id AND gg.genre_id = $1
    )`;
  }
  return selectCards({
    where,
    params,
    orderBy: 'g.rating DESC, g.reviews_count DESC, g.release_date DESC, lower(g.title) ASC',
    limit: 10,
  });
}

export async function releaseRows(filters) {
  const conditions = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.yearFrom !== null && filters.yearFrom !== undefined) {
    conditions.push(`EXTRACT(YEAR FROM g.release_date)::int >= ${add(filters.yearFrom)}`);
  }
  if (filters.yearTo !== null && filters.yearTo !== undefined) {
    conditions.push(`EXTRACT(YEAR FROM g.release_date)::int <= ${add(filters.yearTo)}`);
  }
  if (filters.genreId !== null && filters.genreId !== undefined) {
    const p = add(filters.genreId);
    conditions.push(
      `EXISTS (SELECT 1 FROM game_genres gg WHERE gg.game_id = g.id AND gg.genre_id = ${p})`,
    );
  }
  const where = conditions.length ? conditions.join(' AND ') : 'TRUE';

  const { rows } = await query(
    `SELECT EXTRACT(YEAR FROM g.release_date)::int AS year,
            g.id, g.slug, g.title,
            to_char(g.release_date, 'YYYY-MM-DD') AS release_date,
            g.rating::float8 AS rating,
            g.developer_name AS developer,
            g.publisher_name AS publisher
       FROM v_game_list g
      WHERE ${where}
      ORDER BY g.release_date DESC, lower(g.title) ASC`,
    params,
  );

  return rows.map((row) => ({
    year: row.year,
    id: row.id,
    slug: row.slug,
    title: row.title,
    releaseDate: row.release_date,
    rating: row.rating,
    developer: row.developer,
    publisher: row.publisher,
  }));
}

export async function cardsByCompany(kind, id) {
  const column = kind === 'developer' ? 'developer_id' : 'publisher_id';
  return selectCards({
    where: `g.${column} = $1`,
    params: [id],
    orderBy: 'g.release_date DESC, lower(g.title) ASC',
    limit: 1000,
  });
}

export async function suggestGames(term, limit = 5) {
  const pattern = `%${escapeLike(term)}%`;
  const prefix = `${escapeLike(term)}%`;

  const countResult = await query(
    `SELECT count(*)::int AS total
       FROM v_game_list g
      WHERE translate(lower(g.title), 'ё', 'е') LIKE $1 ESCAPE '\\'`,
    [pattern],
  );

  const { rows } = await query(
    `SELECT ${CARD_COLUMNS}, ${CARD_GENRES},
            CASE
              WHEN translate(lower(g.title), 'ё', 'е') = $2 THEN 0
              WHEN translate(lower(g.title), 'ё', 'е') LIKE $3 ESCAPE '\\' THEN 1
              ELSE 2
            END AS rank
       FROM v_game_list g
       ${GENRES_LATERAL}
      WHERE translate(lower(g.title), 'ё', 'е') LIKE $1 ESCAPE '\\'
      ORDER BY rank ASC, g.rating DESC, g.reviews_count DESC, lower(g.title) ASC
      LIMIT $4`,
    [pattern, term, prefix, limit],
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      year: row.year,
      coverUrl: row.cover_url ?? null,
      rating: row.rating,
    })),
    total: countResult.rows[0].total,
  };
}

// ---------------------------------------------------------------------------
//  Админка: список и форма игры
// ---------------------------------------------------------------------------

const ADMIN_GAME_SORTS = {
  title: 'lower(g.title) ASC',
  releaseDate: 'g.release_date DESC, lower(g.title) ASC',
  rating: 'g.rating ASC, lower(g.title) ASC',
  reviews: 'g.reviews_count DESC, lower(g.title) ASC',
};

const ADMIN_CARD_COLUMNS = `
  g.id, g.title, g.slug,
  to_char(g.release_date, 'YYYY-MM-DD') AS release_date,
  g.cover_url,
  g.rating::float8 AS rating,
  g.reviews_count,
  json_build_object('id', g.developer_id, 'name', g.developer_name) AS developer,
  json_build_object('id', g.publisher_id, 'name', g.publisher_name) AS publisher
`;

export async function listGamesAdmin({ q, page, perPage, offset, sort }) {
  const conditions = [];
  const params = [];
  if (q) {
    params.push(`%${escapeLike(q)}%`);
    conditions.push(`(
      translate(lower(g.title), 'ё', 'е') LIKE $${params.length} ESCAPE '\\'
      OR translate(lower(g.developer_name), 'ё', 'е') LIKE $${params.length} ESCAPE '\\'
      OR translate(lower(g.publisher_name), 'ё', 'е') LIKE $${params.length} ESCAPE '\\'
    )`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = ADMIN_GAME_SORTS[sort] ?? ADMIN_GAME_SORTS.title;

  const countResult = await query(
    `SELECT count(*)::int AS total FROM v_game_list g ${where}`,
    params,
  );

  const limitParam = `$${params.length + 1}`;
  const offsetParam = `$${params.length + 2}`;

  const { rows } = await query(
    `SELECT ${ADMIN_CARD_COLUMNS}
       FROM v_game_list g
       ${where}
      ORDER BY ${orderBy}
      LIMIT ${limitParam} OFFSET ${offsetParam}`,
    [...params, perPage, offset],
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      releaseDate: row.release_date,
      developer: row.developer,
      publisher: row.publisher,
      rating: row.rating,
      reviewsCount: row.reviews_count,
      coverUrl: row.cover_url ?? null,
    })),
    total: countResult.rows[0].total,
    page,
    perPage,
  };
}

export async function findGameAdmin(id) {
  const detail = await findGameByKey(id);
  if (!detail) return null;

  const [genreResult, platformResult, requirements] = await Promise.all([
    query(`SELECT genre_id FROM game_genres WHERE game_id = $1 ORDER BY genre_id`, [id]),
    query(`SELECT platform_id FROM game_platforms WHERE game_id = $1 ORDER BY platform_id`, [id]),
    getRequirements(id),
  ]);

  return {
    id: detail.id,
    title: detail.title,
    slug: detail.slug,
    releaseDate: detail.releaseDate,
    description: detail.description,
    trailerUrl: detail.trailerUrl,
    coverUrl: detail.coverUrl,
    developerId: detail.developer.id,
    publisherId: detail.publisher.id,
    genreIds: genreResult.rows.map((row) => row.genre_id),
    platformIds: platformResult.rows.map((row) => row.platform_id),
    requirements,
    rating: detail.rating,
    reviewsCount: detail.reviewsCount,
  };
}

// ---------------------------------------------------------------------------
//  Админка: проверки и мутации
// ---------------------------------------------------------------------------

export async function existingGenreIds(ids, client = null) {
  if (!ids || ids.length === 0) return [];
  const { rows } = await run(
    client,
    `SELECT id FROM genres WHERE id = ANY($1::int[]) ORDER BY id`,
    [ids],
  );
  return rows.map((row) => row.id);
}

export async function existingPlatformIds(ids, client = null) {
  if (!ids || ids.length === 0) return [];
  const { rows } = await run(
    client,
    `SELECT id FROM platforms WHERE id = ANY($1::int[]) ORDER BY id`,
    [ids],
  );
  return rows.map((row) => row.id);
}

export async function developerExists(id, client = null) {
  const { rows } = await run(client, `SELECT 1 FROM developers WHERE id = $1`, [id]);
  return rows.length > 0;
}

export async function publisherExists(id, client = null) {
  const { rows } = await run(client, `SELECT 1 FROM publishers WHERE id = $1`, [id]);
  return rows.length > 0;
}

export async function slugExists(slug, excludeId = null, client = null) {
  const { rows } = await run(
    client,
    `SELECT 1 FROM games WHERE slug = $1 AND ($2::int IS NULL OR id <> $2) LIMIT 1`,
    [slug, excludeId],
  );
  return rows.length > 0;
}

const GAME_FIELDS = {
  title: 'title',
  slug: 'slug',
  releaseDate: 'release_date',
  description: 'description',
  trailerUrl: 'trailer_url',
  coverUrl: 'cover_url',
  developerId: 'developer_id',
  publisherId: 'publisher_id',
};

function normalizeNullable(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

function toGameColumnValue(field, value) {
  if (field === 'trailerUrl' || field === 'coverUrl') return normalizeNullable(value);
  return value;
}

export async function createGame(data, client) {
  const { rows } = await run(
    client,
    `INSERT INTO games
       (slug, title, release_date, description, trailer_url, cover_url, developer_id, publisher_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      data.slug,
      data.title,
      data.releaseDate,
      data.description ?? '',
      normalizeNullable(data.trailerUrl),
      normalizeNullable(data.coverUrl),
      data.developerId,
      data.publisherId,
    ],
  );
  return rows[0].id;
}

export async function updateGame(id, patch, client) {
  const sets = [];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  for (const [field, column] of Object.entries(GAME_FIELDS)) {
    if (patch[field] === undefined) continue;
    sets.push(`${column} = ${add(toGameColumnValue(field, patch[field]))}`);
  }

  if (sets.length === 0) return false;

  const idParam = add(id);
  const { rowCount } = await run(
    client,
    `UPDATE games SET ${sets.join(', ')} WHERE id = ${idParam}`,
    params,
  );
  return rowCount > 0;
}

export async function replaceRequirements(gameId, requirements, client) {
  await run(client, `DELETE FROM requirements WHERE game_id = $1`, [gameId]);
  if (!requirements) return;

  for (const kind of ['minimum', 'recommended']) {
    const set = requirements[kind];
    if (!set) continue;
    const values = ['os', 'cpu', 'ram', 'gpu', 'disk'].map((key) => normalizeNullable(set[key]));
    await run(
      client,
      `INSERT INTO requirements (game_id, kind, os, cpu, ram, gpu, disk)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [gameId, kind, ...values],
    );
  }
}

export async function replaceGenres(gameId, genreIds, client) {
  await run(client, `DELETE FROM game_genres WHERE game_id = $1`, [gameId]);
  if (genreIds && genreIds.length > 0) {
    await run(
      client,
      `INSERT INTO game_genres (game_id, genre_id)
       SELECT $1, unnest($2::int[])`,
      [gameId, [...new Set(genreIds)]],
    );
  }
}

export async function replacePlatforms(gameId, platformIds, client) {
  await run(client, `DELETE FROM game_platforms WHERE game_id = $1`, [gameId]);
  if (platformIds && platformIds.length > 0) {
    await run(
      client,
      `INSERT INTO game_platforms (game_id, platform_id)
       SELECT $1, unnest($2::int[])`,
      [gameId, [...new Set(platformIds)]],
    );
  }
}

export async function deleteGame(id, client = null) {
  const { rowCount } = await run(client, `DELETE FROM games WHERE id = $1`, [id]);
  return rowCount > 0;
}

export async function gameExists(id, client = null) {
  const { rows } = await run(client, `SELECT 1 FROM games WHERE id = $1`, [id]);
  return rows.length > 0;
}

export default {
  listCatalog,
  home,
  findGameByKey,
  lockGameByKey,
  getGameRating,
  getRequirements,
  getRatingDistribution,
  similarGames,
  topGames,
  releaseRows,
  cardsByCompany,
  suggestGames,
  toGameCard,
  listGamesAdmin,
  findGameAdmin,
  createGame,
  updateGame,
  deleteGame,
  replaceRequirements,
  replaceGenres,
  replacePlatforms,
};
