/**
 * Бизнес-логика каталога, главной, карточки игры, топа, хронологии,
 * страниц компаний и подсказок поиска.
 */
import { AppError } from '../utils/AppError.js';
import { buildCsv, formatCsvDate, formatCsvRating, releasesCsvFileName } from '../utils/csv.js';
import {
  parseCatalogFilters,
  parseEnum,
  parseId,
  parseReleaseFilters,
  normalizeSearchText,
  REVIEW_SORTS,
} from '../utils/filters.js';
import { paginated } from '../utils/pagination.js';
import * as gamesRepo from '../repositories/games.repository.js';
import * as metaRepo from '../repositories/meta.repository.js';
import * as reviewsRepo from '../repositories/reviews.repository.js';

const RELEASES_CSV_COLUMNS = ['Дата', 'Игра', 'Разработчик', 'Издатель', 'Рейтинг'];

export async function getHome() {
  const [homeData, genres] = await Promise.all([
    gamesRepo.home(),
    metaRepo.genresWithCount(8),
  ]);

  return {
    featured: homeData.featured,
    top: homeData.top,
    new: homeData.new,
    discussed: homeData.discussed,
    genres,
  };
}

/** GET /api/games — каталог с фильтрами и пагинацией. */
export async function listCatalog(query, pagination) {
  const filters = parseCatalogFilters(query);
  const { items, total } = await gamesRepo.listCatalog(filters, pagination);
  return paginated(items, total, pagination.page, pagination.perPage);
}

/** GET /api/games/:key — полная карточка + myReview/canReview. */
export async function getGame(key, user = null) {
  const game = await gamesRepo.findGameByKey(key);
  if (!game) throw AppError.notFound('Игра не найдена');

  const [requirements, ratingDistribution, myReview] = await Promise.all([
    gamesRepo.getRequirements(game.id),
    gamesRepo.getRatingDistribution(game.id),
    user ? reviewsRepo.findByGameAndUser(game.id, user.id, user) : Promise.resolve(null),
  ]);

  return {
    ...game,
    requirements,
    ratingDistribution,
    myReview,
    canReview: Boolean(user && !myReview),
  };
}

/** GET /api/games/:key/reviews — публичный список + собственный скрытый отзыв. */
export async function getGameReviews(key, query, user = null, pagination) {
  const game = await gamesRepo.findGameByKey(key);
  if (!game) throw AppError.notFound('Игра не найдена');

  const sort = parseEnum(query.sort, REVIEW_SORTS, 'newest');
  const [{ items, total }, myReview] = await Promise.all([
    reviewsRepo.listForGame(game.id, { sort, ...pagination }, user),
    user ? reviewsRepo.findByGameAndUser(game.id, user.id, user) : Promise.resolve(null),
  ]);

  return {
    ...paginated(items, total, pagination.page, pagination.perPage),
    myReview,
  };
}

/** GET /api/games/:key/similar — до 4 игр по общим жанрам. */
export async function getSimilarGames(key) {
  const game = await gamesRepo.findGameByKey(key);
  if (!game) throw AppError.notFound('Игра не найдена');
  const items = await gamesRepo.similarGames(game.id);
  return { items };
}

/** GET /api/top?genre= — до 10 вышедших игр. */
export async function getTop(query) {
  const genreId = parseId(query.genre);
  const items = await gamesRepo.topGames(genreId);
  return { items };
}

/** GET /api/releases — группировка по годам + сводка. */
export async function getReleases(query) {
  const filters = parseReleaseFilters(query);
  const rows = await gamesRepo.releaseRows(filters);

  const groupsMap = new Map();
  for (const row of rows) {
    if (!groupsMap.has(row.year)) groupsMap.set(row.year, []);
    groupsMap.get(row.year).push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      releaseDate: row.releaseDate,
      rating: row.rating,
      developer: row.developer,
      publisher: row.publisher,
    });
  }

  const groups = [...groupsMap.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, items]) => ({ year, items }));

  const years = rows.map((row) => row.year);

  return {
    groups,
    summary: {
      games: rows.length,
      yearFrom: years.length ? Math.min(...years) : null,
      yearTo: years.length ? Math.max(...years) : null,
    },
    total: rows.length,
  };
}

/** Та же выборка, что и GET /api/releases, но в CSV (BOM, `;`). */
export async function getReleasesCsv(query) {
  const data = await getReleases(query);
  const rows = [];
  for (const group of data.groups) {
    for (const item of group.items) {
      rows.push([
        formatCsvDate(item.releaseDate),
        item.title,
        item.developer,
        item.publisher,
        formatCsvRating(item.rating),
      ]);
    }
  }

  return {
    csv: buildCsv(RELEASES_CSV_COLUMNS, rows),
    fileName: releasesCsvFileName(),
  };
}

/** GET /api/developers/:id и /api/publishers/:id. */
export async function getCompany(kind, id) {
  const numericId = parseId(id);
  if (numericId === null) throw AppError.notFound('Компания не найдена');

  const row =
    kind === 'developer'
      ? await metaRepo.findDeveloper(numericId)
      : await metaRepo.findPublisher(numericId);

  if (!row) {
    throw AppError.notFound(kind === 'developer' ? 'Разработчик не найден' : 'Издатель не найден');
  }

  const items = await gamesRepo.cardsByCompany(kind, numericId);
  return { company: metaRepo.toCompanyDto(row), games: items };
}

/** GET /api/search/suggest?q= — до 5 игр. Меньше 2 символов — пусто. */
export async function suggest(query) {
  const term = normalizeSearchText(query.q);
  if (term.length < 2) return { items: [], total: 0 };
  return gamesRepo.suggestGames(term, 5);
}

export default {
  getHome,
  listCatalog,
  getGame,
  getGameReviews,
  getSimilarGames,
  getTop,
  getReleases,
  getReleasesCsv,
  getCompany,
  suggest,
};
