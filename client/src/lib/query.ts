import type { CatalogQuery } from '../api/types';

export function parsePositiveInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function parseYear(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) return undefined;
  return parsed;
}

export function parseRating(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 5) return undefined;
  return parsed;
}

export function parseSort(value: string | null): CatalogQuery['sort'] {
  return value === 'newest' || value === 'title' || value === 'reviews' || value === 'rating' ? value : 'rating';
}

/** Читает фильтры каталога из URL. Некорректные значения молча отбрасываются. */
export function catalogQueryFromParams(params: URLSearchParams): CatalogQuery {
  const q = params.get('q')?.trim() ?? '';
  return {
    q: q.length >= 2 ? q.slice(0, 80) : undefined,
    genre: parsePositiveInt(params.get('genre')),
    platform: parsePositiveInt(params.get('platform')),
    yearFrom: parseYear(params.get('yearFrom')),
    yearTo: parseYear(params.get('yearTo')),
    ratingMin: parseRating(params.get('ratingMin')),
    developer: parsePositiveInt(params.get('developer')),
    publisher: parsePositiveInt(params.get('publisher')),
    sort: parseSort(params.get('sort')),
    page: parsePositiveInt(params.get('page')) ?? 1,
  };
}

/** Собирает URLSearchParams из фильтров, опуская пустые значения. */
export function catalogParamsFromQuery(query: CatalogQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.genre) params.set('genre', String(query.genre));
  if (query.platform) params.set('platform', String(query.platform));
  if (query.yearFrom) params.set('yearFrom', String(query.yearFrom));
  if (query.yearTo) params.set('yearTo', String(query.yearTo));
  if (query.ratingMin) params.set('ratingMin', String(query.ratingMin));
  if (query.developer) params.set('developer', String(query.developer));
  if (query.publisher) params.set('publisher', String(query.publisher));
  if (query.sort && query.sort !== 'rating') params.set('sort', query.sort);
  if (query.page && query.page > 1) params.set('page', String(query.page));
  return params;
}
