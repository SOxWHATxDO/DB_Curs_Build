/**
 * Транслитерация и slug. Используется админкой при создании игры
 * (slug можно ввести вручную, но клиент умеет генерировать его из названия).
 */
const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/**
 * Приводит произвольную строку к виду `^[a-z0-9]+(-[a-z0-9]+)*$`.
 * @param {string} input
 * @returns {string}
 */
export function slugify(input) {
  const normalized = String(input ?? '')
    .toLowerCase()
    .split('')
    .map((char) => (TRANSLIT[char] !== undefined ? TRANSLIT[char] : char))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  return normalized.slice(0, 140).replace(/-+$/g, '');
}

/** Проверка slug по правилу схемы БД. */
export function isValidSlug(value) {
  return typeof value === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) && value.length <= 140;
}

export default slugify;
