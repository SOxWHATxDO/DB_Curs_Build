/**
 * Фильтры каталога (§8.2 GET /api/meta/filters).
 */
import * as meta from '../repositories/meta.repository.js';

export function getFilters() {
  return meta.filters();
}

export default { getFilters };
