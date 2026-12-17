/**
 * Разбор и нормализация параметров каталога, топа и хронологии.
 *
 * Некорректные ID, годы и рейтинги не роняют запрос: параметр игнорируется
 * (как «фильтр сбрасывается» в §3.2). `q` обрезается до 80 символов,
 * `ё` приводится к `е`, лишние пробелы схлопываются.
 */

export const CATALOG_SORTS = ['rating', 'newest', 'title', 'reviews'];
export const REVIEW_SORTS = ['newest', 'oldest', 'highest', 'lowest'];
export const MODERATION_STATUSES = ['published', 'hidden', 'all'];

/** Схлопывает пробелы, обрезает и нормализует регистр/ё. */
export function normalizeSearchText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ё/g, 'е')
    .replace(/Ё/g, 'Е')
    .toLowerCase()
    .slice(0, 80);
}

/**
 * Поисковая строка каталога: меньше 2 символов — поиска нет.
 * @returns {string | null}
 */
export function parseSearchQuery(value) {
  if (value === undefined || value === null) return null;
  const normalized = normalizeSearchText(value);
  return normalized.length >= 2 ? normalized : null;
}

/** Положительный целочисленный ID или null. */
export function parseId(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= 2_147_483_647 ? number : null;
}

/** Год из диапазона схемы: 1950–2100 или null. */
export function parseYear(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1950 && number <= 2100 ? number : null;
}

/** Рейтинг 0–5 (допускаются десятые) или null. */
export function parseRatingMin(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 5) return null;
  return Math.round(number * 10) / 10;
}

/** Значение из белого списка или значение по умолчанию. */
export function parseEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

/** Фильтры каталога §8.3. */
export function parseCatalogFilters(query = {}) {
  let yearFrom = parseYear(query.yearFrom);
  let yearTo = parseYear(query.yearTo);
  if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
    [yearFrom, yearTo] = [yearTo, yearFrom];
  }

  const q = parseSearchQuery(query.q);

  return {
    q,
    tokens: q ? q.split(' ') : [],
    genreId: parseId(query.genre),
    platformId: parseId(query.platform),
    yearFrom,
    yearTo,
    ratingMin: parseRatingMin(query.ratingMin),
    developerId: parseId(query.developer),
    publisherId: parseId(query.publisher),
    sort: parseEnum(query.sort, CATALOG_SORTS, 'rating'),
  };
}

/** Фильтры хронологии: год от/до и жанр. */
export function parseReleaseFilters(query = {}) {
  let yearFrom = parseYear(query.yearFrom);
  let yearTo = parseYear(query.yearTo);
  if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
    [yearFrom, yearTo] = [yearTo, yearFrom];
  }
  return { yearFrom, yearTo, genreId: parseId(query.genre) };
}
