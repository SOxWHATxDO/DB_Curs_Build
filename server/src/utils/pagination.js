/**
 * Пагинация: разбор query-параметров и сборка ответа контракта §8.1.
 */
const DEFAULT_PER_PAGE = 24;
const MAX_PER_PAGE = 60;

function toPositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number)) return fallback;
  return number;
}

/**
 * @param {Record<string, unknown>} query
 * @param {{ defaultPerPage?: number, maxPerPage?: number }} [options]
 * @returns {{ page: number, perPage: number, offset: number }}
 */
export function parsePagination(query = {}, options = {}) {
  const defaultPerPage = options.defaultPerPage ?? DEFAULT_PER_PAGE;
  const maxPerPage = options.maxPerPage ?? MAX_PER_PAGE;

  const rawPage = toPositiveInt(query.page, 1);
  const rawPerPage = toPositiveInt(query.perPage, defaultPerPage);

  const page = rawPage >= 1 ? rawPage : 1;
  const perPage = Math.min(Math.max(rawPerPage, 1), maxPerPage);

  return { page, perPage, offset: (page - 1) * perPage };
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} total
 * @param {number} page
 * @param {number} perPage
 */
export function paginated(items, total, page, perPage) {
  return {
    items,
    page,
    perPage,
    total,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export default parsePagination;
