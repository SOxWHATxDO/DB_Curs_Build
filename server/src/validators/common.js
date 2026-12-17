/**
 * Общие правила Zod и тексты ошибок из §9.5.
 * Все строки обрезаются по краям; пустые необязательные поля приводятся к null.
 */
import { z } from 'zod';

export const MESSAGES = {
  login: 'Логин от 3 до 50 символов: латиница, цифры, _ и -',
  email: 'Введите корректный e-mail',
  password: 'Пароль от 8 до 64 символов',
  passwordConfirm: 'Пароли не совпадают',
  rating: 'Поставьте оценку от 1 до 5',
  reviewText: 'Отзыв от 12 до 1000 символов',
  gameTitle: 'Укажите название игры',
  slug: 'Slug: латиница, цифры и дефис',
  releaseDate: 'Укажите корректную дату',
  trailer: 'Ссылка должна начинаться с http:// или https://',
  cover: 'Укажите корректный адрес обложки',
  reason: 'Опишите причину',
  role: 'Недопустимая роль',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Обрезанная строка с границами длины и русским сообщением. */
export function trimmedString(min, max, message) {
  return z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: message, invalid_type_error: message })
      .min(min, message)
      .max(max, message),
  );
}

/**
 * Необязательная строка: пустая → null, иначе trim и проверка длины.
 * Отсутствие ключа (undefined) остаётся undefined — PATCH не меняет поле.
 */
export function optionalText(max, message = `Не длиннее ${max} символов`) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z
      .string({ invalid_type_error: message })
      .trim()
      .max(max, message)
      .nullable()
      .optional(),
  );
}

/** Обязательная http(s)-ссылка. */
export function httpUrl(max = 255, message = MESSAGES.trailer) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z
      .string({ invalid_type_error: message })
      .trim()
      .max(max, message)
      .refine((value) => value === null || /^https?:\/\//i.test(value), message)
      .nullable()
      .optional(),
  );
}

/** Обложка: http(s) или относительный путь `/...`; пусто → null. */
export const coverUrlSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string({ invalid_type_error: MESSAGES.cover })
    .trim()
    .max(255, MESSAGES.cover)
    .refine((value) => value === null || /^(https?:\/\/|\/)/i.test(value), MESSAGES.cover)
    .nullable()
    .optional(),
);

/** Аватар: http(s) или `/...`; пусто → null. */
export const avatarUrlSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string({ invalid_type_error: 'Укажите корректный адрес аватара' })
    .trim()
    .max(255, 'Укажите корректный адрес аватара')
    .refine(
      (value) => value === null || /^(https?:\/\/|\/)/i.test(value),
      'Укажите корректный адрес аватара',
    )
    .nullable()
    .optional(),
);

export function emailField() {
  return z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: MESSAGES.email, invalid_type_error: MESSAGES.email })
      .min(5, MESSAGES.email)
      .max(100, MESSAGES.email)
      .refine((value) => EMAIL_RE.test(value), MESSAGES.email),
  );
}

export function slugField() {
  return z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
    z
      .string({ required_error: MESSAGES.slug, invalid_type_error: MESSAGES.slug })
      .min(3, MESSAGES.slug)
      .max(140, MESSAGES.slug)
      .refine((value) => SLUG_RE.test(value), MESSAGES.slug),
  );
}

/** Дата `YYYY-MM-DD` в границах схемы: 1950–2100. */
export const releaseDateField = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z
    .string({ required_error: MESSAGES.releaseDate, invalid_type_error: MESSAGES.releaseDate })
    .refine((value) => {
      if (!DATE_RE.test(value)) return false;
      const [year, month, day] = value.split('-').map(Number);
      if (year < 1950 || year > 2100) return false;
      const date = new Date(Date.UTC(year, month - 1, day));
      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      );
    }, MESSAGES.releaseDate),
);

/** Необязательный положительный ID. */
export const idField = z.coerce
  .number({ invalid_type_error: 'Выберите значение из списка' })
  .int('Выберите значение из списка')
  .positive('Выберите значение из списка');

export const roleField = z.enum(['user', 'moderator', 'admin'], {
  errorMap: () => ({ message: MESSAGES.role }),
});

/** Приводит ошибки Zod к `fields` контракта §8.1 (первая ошибка на поле). */
export function formatZodError(error) {
  const fields = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.map(String).join('.') : '_form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}
