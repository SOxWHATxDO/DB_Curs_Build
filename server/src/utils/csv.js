/**
 * CSV для выгрузки хронологии.
 *
 * Требования §4.5/§8.2: разделитель `;`, UTF-8 с BOM, колонки
 * «Дата;Игра;Разработчик;Издатель;Рейтинг», имя файла
 * neon-vault-releases-YYYY-MM-DD.csv.
 */
export const CSV_BOM = '\uFEFF';
export const CSV_DELIMITER = ';';

/**
 * Экранирует одно поле: кавычки удваиваются, поле оборачивается в кавычки,
 * если содержит разделитель, кавычку или перевод строки.
 */
export function escapeCsvField(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[";\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Собирает CSV-текст с BOM.
 * @param {string[]} columns заголовки
 * @param {Array<Array<unknown>>} rows строки
 */
export function buildCsv(columns, rows) {
  const lines = [columns.map(escapeCsvField).join(CSV_DELIMITER)];
  for (const row of rows) {
    lines.push(row.map(escapeCsvField).join(CSV_DELIMITER));
  }
  return `${CSV_BOM}${lines.join('\r\n')}\r\n`;
}

/** `2026-03-12` → `12.03.2026` (формат даты из §13.6). */
export function formatCsvDate(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}.${month}.${year}`;
}

/** Рейтинг в CSV — с десятичной запятой: 4,7. */
export function formatCsvRating(rating) {
  const number = Number(rating);
  if (!Number.isFinite(number)) return '';
  return number.toFixed(1).replace('.', ',');
}

/** Имя файла выгрузки на текущую дату (локальную). */
export function releasesCsvFileName(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `neon-vault-releases-${year}-${month}-${day}.csv`;
}

export default buildCsv;
