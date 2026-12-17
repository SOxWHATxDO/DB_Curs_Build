/**
 * Схемы игры для админки (§4.9, §9.5).
 *
 * POST требует обязательные поля; PATCH — те же поля, но все необязательные:
 * отсутствующий ключ означает «не менять».
 */
import { z } from 'zod';
import {
  MESSAGES,
  coverUrlSchema,
  httpUrl,
  idField,
  releaseDateField,
  slugField,
  trimmedString,
} from './common.js';

const requirementSet = z
  .object({
    os: z.string().trim().max(120).nullish(),
    cpu: z.string().trim().max(120).nullish(),
    ram: z.string().trim().max(60).nullish(),
    gpu: z.string().trim().max(120).nullish(),
    disk: z.string().trim().max(60).nullish(),
  })
  .nullable();

const requirementsSchema = z
  .object({
    minimum: requirementSet.optional(),
    recommended: requirementSet.optional(),
  })
  .nullable()
  .optional();

const descriptionField = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z.string({ invalid_type_error: 'Описание не длиннее 5000 символов' }).max(5000, 'Описание не длиннее 5000 символов').optional(),
);

const genreIdsField = z
  .array(idField, { invalid_type_error: 'Выберите жанры из списка' })
  .max(20, 'Слишком много жанров')
  .optional();

const platformIdsField = z
  .array(idField, { invalid_type_error: 'Выберите платформы из списка' })
  .max(20, 'Слишком много платформ')
  .optional();

export const gameCreateSchema = z.object({
  title: trimmedString(1, 200, MESSAGES.gameTitle),
  slug: slugField(),
  releaseDate: releaseDateField,
  description: descriptionField,
  trailerUrl: httpUrl(),
  coverUrl: coverUrlSchema,
  developerId: idField,
  publisherId: idField,
  genreIds: genreIdsField,
  platformIds: platformIdsField,
  requirements: requirementsSchema,
});

export const gameUpdateSchema = gameCreateSchema.partial();

/** ID игры в админских маршрутах. */
export const gameIdSchema = z.object({ id: idField });
