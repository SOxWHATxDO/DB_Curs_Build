/**
 * Схемы админки: справочники и пользователи (§4.9, §9.5).
 */
import { z } from 'zod';
import {
  MESSAGES,
  httpUrl,
  idField,
  optionalText,
  roleField,
  trimmedString,
} from './common.js';

export const genreCreateSchema = z.object({
  name: trimmedString(1, 80, 'Укажите название жанра'),
  description: optionalText(2000, 'Описание не длиннее 2000 символов'),
});

export const genreUpdateSchema = genreCreateSchema.partial();

export const platformCreateSchema = z.object({
  name: trimmedString(1, 80, 'Укажите название платформы'),
  manufacturer: optionalText(120, 'Производитель не длиннее 120 символов'),
});

export const platformUpdateSchema = platformCreateSchema.partial();

export const companyCreateSchema = z.object({
  name: trimmedString(1, 120, 'Укажите название компании'),
  country: optionalText(80, 'Страна не длиннее 80 символов'),
  website: httpUrl(255, 'Ссылка должна начинаться с http:// или https://'),
});

export const companyUpdateSchema = companyCreateSchema.partial();

export const userRoleSchema = z.object({ role: roleField });

export const adminIdSchema = z.object({ id: idField });

export const adminUserListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  role: roleField.optional(),
  page: z.coerce.number().int().min(1).optional(),
  perPage: z.coerce.number().int().min(1).max(60).optional(),
});

export const adminGameListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['title', 'releaseDate', 'rating', 'reviews']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  perPage: z.coerce.number().int().min(1).max(60).optional(),
});

export { idField, roleField, MESSAGES };
