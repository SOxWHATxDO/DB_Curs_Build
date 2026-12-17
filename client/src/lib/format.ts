const numberFormatter = new Intl.NumberFormat('ru-RU');

/** 1240 → «1 240» */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 4.7 → «4,7»; 0 → «—» (оценок нет) */
export function formatRating(value: number): string {
  if (!value || value <= 0) return '—';
  return value.toFixed(1).replace('.', ',');
}

/** ISO «2026-03-12» или timestamp → «12.03.2026» */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const [datePart] = value.split('T');
  const [year, month, day] = datePart.split('-');
  if (!year || !month || !day) return '—';
  return `${day}.${month}.${year}`;
}

/** ISO timestamp → «12.03.2026, 14:30» */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDate(value);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}, ${hours}:${minutes}`;
}

export function formatYearRange(from: number | null, to: number | null): string {
  if (from && to) return from === to ? String(from) : `${from}–${to}`;
  if (from) return `с ${from}`;
  if (to) return `до ${to}`;
  return '—';
}

export function plural(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

export function gamesLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, 'игра', 'игры', 'игр')}`;
}

export function reviewsLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, 'отзыв', 'отзыва', 'отзывов')}`;
}

export function ratingLabel(count: number): string {
  return `${formatNumber(count)} ${plural(count, 'оценка', 'оценки', 'оценок')}`;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Первая буква названия для градиентной заглушки обложки. */
export function initial(title: string): string {
  return title.trim().charAt(0).toUpperCase() || '?';
}

export function formatPercent(part: number, total: number): string {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}
