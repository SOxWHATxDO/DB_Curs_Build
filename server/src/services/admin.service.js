/**
 * Бизнес-правила админки: CRUD каталога, справочники, пользователи и роли.
 * Все проверки целостности — здесь; SQL остаётся в репозиториях.
 */
import { withTransaction } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { parseEnum, parseId, normalizeSearchText } from '../utils/filters.js';
import { paginated } from '../utils/pagination.js';
import * as gamesRepo from '../repositories/games.repository.js';
import * as metaRepo from '../repositories/meta.repository.js';
import * as usersRepo from '../repositories/users.repository.js';

const GAME_SORTS = ['title', 'releaseDate', 'rating', 'reviews'];
const ENTITY_SORTS = ['name', 'games'];
const USER_SORTS = ['login', 'registeredAt', 'reviews', 'role'];
const USER_ROLES = ['user', 'moderator', 'admin'];

/** «в 1 игре» / «в 5 играх». */
function gamesWord(count) {
  return count % 10 === 1 && count % 100 !== 11 ? 'игре' : 'играх';
}

/** Ошибки PostgreSQL 23505/23503 → 409 с русским текстом, без SQL наружу. */
function mapPgError(error, messages) {
  if (error?.code === '23505') {
    return new AppError(409, 'CONFLICT', messages.unique ?? 'Такая запись уже существует');
  }
  if (error?.code === '23503') {
    return new AppError(409, 'CONFLICT', messages.fk ?? 'Запись используется и не может быть удалена');
  }
  return error;
}

function requireId(value, message = 'Запись не найдена') {
  const id = parseId(value);
  if (id === null) throw AppError.notFound(message);
  return id;
}

// ---------------------------------------------------------------------------
//  Счётчики
// ---------------------------------------------------------------------------

export function getSummary() {
  return metaRepo.adminSummary();
}

// ---------------------------------------------------------------------------
//  Игры
// ---------------------------------------------------------------------------

export async function listGames(query, pagination) {
  const q = normalizeSearchText(query.q) || null;
  const sort = parseEnum(query.sort, GAME_SORTS, 'title');
  const result = await gamesRepo.listGamesAdmin({ q, sort, ...pagination });
  return paginated(result.items, result.total, result.page, result.perPage);
}

export async function getGame(value) {
  const id = requireId(value, 'Игра не найдена');
  const game = await gamesRepo.findGameAdmin(id);
  if (!game) throw AppError.notFound('Игра не найдена');
  return { game };
}

/** Проверяет ссылки игры на существующие справочники. */
async function assertGameReferences(data, client) {
  const fields = {};

  if (
    data.developerId !== undefined &&
    !(await gamesRepo.developerExists(data.developerId, client))
  ) {
    fields.developerId = 'Выберите разработчика из списка';
  }
  if (
    data.publisherId !== undefined &&
    !(await gamesRepo.publisherExists(data.publisherId, client))
  ) {
    fields.publisherId = 'Выберите издателя из списка';
  }
  if (data.genreIds !== undefined) {
    const unique = [...new Set(data.genreIds)];
    const existing = await gamesRepo.existingGenreIds(unique, client);
    if (existing.length !== unique.length) {
      fields.genreIds = 'Выберите жанры из списка';
    }
  }
  if (data.platformIds !== undefined) {
    const unique = [...new Set(data.platformIds)];
    const existing = await gamesRepo.existingPlatformIds(unique, client);
    if (existing.length !== unique.length) {
      fields.platformIds = 'Выберите платформы из списка';
    }
  }

  if (Object.keys(fields).length > 0) throw AppError.validation(fields);
}

export async function createGame(data) {
  let gameId;
  try {
    gameId = await withTransaction(async (client) => {
      if (await gamesRepo.slugExists(data.slug, null, client)) {
        throw new AppError(409, 'CONFLICT', 'Игра с таким slug уже существует');
      }
      await assertGameReferences(data, client);

      const id = await gamesRepo.createGame(data, client);
      await gamesRepo.replaceRequirements(id, data.requirements ?? null, client);
      await gamesRepo.replaceGenres(id, data.genreIds ?? [], client);
      await gamesRepo.replacePlatforms(id, data.platformIds ?? [], client);
      return id;
    });
  } catch (error) {
    throw mapPgError(error, { unique: 'Игра с таким slug уже существует' });
  }

  return getGame(gameId);
}

export async function updateGame(value, data) {
  const id = requireId(value, 'Игра не найдена');

  try {
    await withTransaction(async (client) => {
      const current = await gamesRepo.findGameByKey(id, client);
      if (!current) throw AppError.notFound('Игра не найдена');

      if (data.slug !== undefined && (await gamesRepo.slugExists(data.slug, id, client))) {
        throw new AppError(409, 'CONFLICT', 'Игра с таким slug уже существует');
      }
      await assertGameReferences(data, client);

      await gamesRepo.updateGame(id, data, client);

      if (data.requirements !== undefined) {
        await gamesRepo.replaceRequirements(id, data.requirements, client);
      }
      if (data.genreIds !== undefined) {
        await gamesRepo.replaceGenres(id, data.genreIds, client);
      }
      if (data.platformIds !== undefined) {
        await gamesRepo.replacePlatforms(id, data.platformIds, client);
      }
    });
  } catch (error) {
    throw mapPgError(error, { unique: 'Игра с таким slug уже существует' });
  }

  return getGame(id);
}

export async function deleteGame(value) {
  const id = requireId(value, 'Игра не найдена');
  try {
    const deleted = await gamesRepo.deleteGame(id);
    if (!deleted) throw AppError.notFound('Игра не найдена');
  } catch (error) {
    throw mapPgError(error, { fk: 'Нельзя удалить игру: она используется' });
  }
}

// ---------------------------------------------------------------------------
//  Жанры
// ---------------------------------------------------------------------------

export async function listGenres(query, pagination) {
  const q = normalizeSearchText(query.q) || null;
  const sort = parseEnum(query.sort, ENTITY_SORTS, 'name');
  const result = await metaRepo.listGenresAdmin({ q, sort, ...pagination });
  return paginated(result.items, result.total, result.page, result.perPage);
}

export async function getGenre(value) {
  const id = requireId(value, 'Жанр не найден');
  const genre = await metaRepo.findGenre(id);
  if (!genre) throw AppError.notFound('Жанр не найден');
  return { genre };
}

export async function createGenre(data) {
  try {
    const row = await metaRepo.createGenre(data);
    return { genre: await metaRepo.findGenre(row.id) };
  } catch (error) {
    throw mapPgError(error, { unique: 'Жанр с таким названием уже существует' });
  }
}

export async function updateGenre(value, data) {
  const id = requireId(value, 'Жанр не найден');
  const current = await metaRepo.findGenre(id);
  if (!current) throw AppError.notFound('Жанр не найден');

  try {
    await metaRepo.updateGenre(id, data);
  } catch (error) {
    throw mapPgError(error, { unique: 'Жанр с таким названием уже существует' });
  }

  const genre = await metaRepo.findGenre(id);
  return { genre };
}

export async function deleteGenre(value) {
  const id = requireId(value, 'Жанр не найден');
  const current = await metaRepo.findGenre(id);
  if (!current) throw AppError.notFound('Жанр не найден');

  const count = await metaRepo.countGenreGames(id);
  if (count > 0) {
    throw AppError.conflict(
      `Нельзя удалить жанр «${current.name}»: он используется в ${count} ${gamesWord(count)}`,
    );
  }

  try {
    await metaRepo.deleteGenre(id);
  } catch (error) {
    throw mapPgError(error, { fk: 'Нельзя удалить жанр, пока он используется в играх' });
  }
}

// ---------------------------------------------------------------------------
//  Платформы
// ---------------------------------------------------------------------------

export async function listPlatforms(query, pagination) {
  const q = normalizeSearchText(query.q) || null;
  const sort = parseEnum(query.sort, ENTITY_SORTS, 'name');
  const result = await metaRepo.listPlatformsAdmin({ q, sort, ...pagination });
  return paginated(result.items, result.total, result.page, result.perPage);
}

export async function getPlatform(value) {
  const id = requireId(value, 'Платформа не найдена');
  const platform = await metaRepo.findPlatform(id);
  if (!platform) throw AppError.notFound('Платформа не найдена');
  return { platform };
}

export async function createPlatform(data) {
  try {
    const row = await metaRepo.createPlatform(data);
    return { platform: await metaRepo.findPlatform(row.id) };
  } catch (error) {
    throw mapPgError(error, { unique: 'Платформа с таким названием уже существует' });
  }
}

export async function updatePlatform(value, data) {
  const id = requireId(value, 'Платформа не найдена');
  const current = await metaRepo.findPlatform(id);
  if (!current) throw AppError.notFound('Платформа не найдена');

  try {
    await metaRepo.updatePlatform(id, data);
  } catch (error) {
    throw mapPgError(error, { unique: 'Платформа с таким названием уже существует' });
  }

  const platform = await metaRepo.findPlatform(id);
  return { platform };
}

export async function deletePlatform(value) {
  const id = requireId(value, 'Платформа не найдена');
  const current = await metaRepo.findPlatform(id);
  if (!current) throw AppError.notFound('Платформа не найдена');

  const count = await metaRepo.countPlatformGames(id);
  if (count > 0) {
    throw AppError.conflict(
      `Нельзя удалить платформу «${current.name}»: она используется в ${count} ${gamesWord(count)}`,
    );
  }

  try {
    await metaRepo.deletePlatform(id);
  } catch (error) {
    throw mapPgError(error, { fk: 'Нельзя удалить платформу, пока она используется в играх' });
  }
}

// ---------------------------------------------------------------------------
//  Разработчики и издатели
// ---------------------------------------------------------------------------

const COMPANY_META = {
  developer: {
    title: 'Разработчик',
    notFound: 'Разработчик не найден',
    unique: 'Разработчик с таким названием уже существует',
    fk: 'Нельзя удалить разработчика: у него есть игры',
    inUse: (name, count) => `Нельзя удалить разработчика «${name}»: у него есть игры (${count})`,
  },
  publisher: {
    title: 'Издатель',
    notFound: 'Издатель не найден',
    unique: 'Издатель с таким названием уже существует',
    fk: 'Нельзя удалить издателя: у него есть игры',
    inUse: (name, count) => `Нельзя удалить издателя «${name}»: у него есть игры (${count})`,
  },
};

function companyMeta(kind) {
  const meta = COMPANY_META[kind];
  if (!meta) throw new Error(`Неизвестный тип компании: ${kind}`);
  return meta;
}

export async function listCompanies(kind, query, pagination) {
  companyMeta(kind);
  const q = normalizeSearchText(query.q) || null;
  const sort = parseEnum(query.sort, ENTITY_SORTS, 'name');
  const result = await metaRepo.listCompaniesAdmin(kind, { q, sort, ...pagination });
  return paginated(result.items, result.total, result.page, result.perPage);
}

export async function getCompany(kind, value) {
  const meta = companyMeta(kind);
  const id = requireId(value, meta.notFound);
  const company = await metaRepo.findCompanyAdmin(kind, id);
  if (!company) throw AppError.notFound(meta.notFound);
  return { company };
}

export async function createCompany(kind, data) {
  const meta = companyMeta(kind);
  try {
    const row = await metaRepo.createCompany(kind, data);
    return { company: await metaRepo.findCompanyAdmin(kind, row.id) };
  } catch (error) {
    throw mapPgError(error, { unique: meta.unique });
  }
}

export async function updateCompany(kind, value, data) {
  const meta = companyMeta(kind);
  const id = requireId(value, meta.notFound);
  const current = await metaRepo.findCompanyAdmin(kind, id);
  if (!current) throw AppError.notFound(meta.notFound);

  try {
    await metaRepo.updateCompany(kind, id, data);
  } catch (error) {
    throw mapPgError(error, { unique: meta.unique });
  }

  return { company: await metaRepo.findCompanyAdmin(kind, id) };
}

export async function deleteCompany(kind, value) {
  const meta = companyMeta(kind);
  const id = requireId(value, meta.notFound);
  const current = await metaRepo.findCompanyAdmin(kind, id);
  if (!current) throw AppError.notFound(meta.notFound);

  const count = await metaRepo.countCompanyGames(kind, id);
  if (count > 0) throw AppError.conflict(meta.inUse(current.name, count));

  try {
    await metaRepo.deleteCompany(kind, id);
  } catch (error) {
    throw mapPgError(error, { fk: meta.fk });
  }
}

// ---------------------------------------------------------------------------
//  Пользователи и роли
// ---------------------------------------------------------------------------

export async function listUsers(query, pagination) {
  const q = normalizeSearchText(query.q) || null;
  const role = USER_ROLES.includes(query.role) ? query.role : null;
  const sort = parseEnum(query.sort, USER_SORTS, 'registeredAt');
  const result = await usersRepo.listForAdmin({ q, role, sort, ...pagination });
  return paginated(result.items, result.total, result.page, result.perPage);
}

export async function setUserRole(value, role, actor) {
  const id = requireId(value, 'Пользователь не найден');
  const target = await usersRepo.findById(id);
  if (!target) throw AppError.notFound('Пользователь не найден');

  if (target.id === actor.id) {
    throw AppError.conflict('Нельзя изменить свою роль');
  }
  if (target.role === 'admin' && role !== 'admin' && (await usersRepo.countAdmins()) <= 1) {
    throw AppError.conflict('Нельзя понизить последнего администратора');
  }

  const row = await usersRepo.setRole(id, role);
  return { user: usersRepo.toUserDto(row) };
}

export async function deleteUser(value, actor) {
  const id = requireId(value, 'Пользователь не найден');
  if (id === actor.id) {
    throw AppError.conflict('Нельзя удалить свой аккаунт');
  }

  const target = await usersRepo.findById(id);
  if (!target) throw AppError.notFound('Пользователь не найден');

  if (target.role === 'admin' && (await usersRepo.countAdmins()) <= 1) {
    throw AppError.conflict('Нельзя удалить последнего администратора');
  }

  // Отзывы удаляются каскадом, триггер пересчитает рейтинги затронутых игр.
  await usersRepo.remove(id);
}

export default {
  getSummary,
  listGames,
  getGame,
  createGame,
  updateGame,
  deleteGame,
  listGenres,
  getGenre,
  createGenre,
  updateGenre,
  deleteGenre,
  listPlatforms,
  getPlatform,
  createPlatform,
  updatePlatform,
  deletePlatform,
  listCompanies,
  getCompany,
  createCompany,
  updateCompany,
  deleteCompany,
  listUsers,
  setUserRole,
  deleteUser,
};
