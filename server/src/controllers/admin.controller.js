/**
 * HTTP-слой админки. Только разбор запроса и формирование ответа.
 */
import { parsePagination } from '../utils/pagination.js';
import * as adminService from '../services/admin.service.js';

const ADMIN_PAGINATION = { defaultPerPage: 20 };

export async function summary(req, res) {
  res.status(200).json(await adminService.getSummary());
}

// --- игры -----------------------------------------------------------------

export async function listGames(req, res) {
  const pagination = parsePagination(req.query, ADMIN_PAGINATION);
  res.status(200).json(await adminService.listGames(req.query, pagination));
}

export async function getGame(req, res) {
  res.status(200).json(await adminService.getGame(req.params.id));
}

export async function createGame(req, res) {
  res.status(201).json(await adminService.createGame(req.body));
}

export async function updateGame(req, res) {
  res.status(200).json(await adminService.updateGame(req.params.id, req.body));
}

export async function deleteGame(req, res) {
  await adminService.deleteGame(req.params.id);
  res.status(204).end();
}

// --- жанры ----------------------------------------------------------------

export async function listGenres(req, res) {
  const pagination = parsePagination(req.query, ADMIN_PAGINATION);
  res.status(200).json(await adminService.listGenres(req.query, pagination));
}

export async function getGenre(req, res) {
  res.status(200).json(await adminService.getGenre(req.params.id));
}

export async function createGenre(req, res) {
  res.status(201).json(await adminService.createGenre(req.body));
}

export async function updateGenre(req, res) {
  res.status(200).json(await adminService.updateGenre(req.params.id, req.body));
}

export async function deleteGenre(req, res) {
  await adminService.deleteGenre(req.params.id);
  res.status(204).end();
}

// --- платформы ------------------------------------------------------------

export async function listPlatforms(req, res) {
  const pagination = parsePagination(req.query, ADMIN_PAGINATION);
  res.status(200).json(await adminService.listPlatforms(req.query, pagination));
}

export async function getPlatform(req, res) {
  res.status(200).json(await adminService.getPlatform(req.params.id));
}

export async function createPlatform(req, res) {
  res.status(201).json(await adminService.createPlatform(req.body));
}

export async function updatePlatform(req, res) {
  res.status(200).json(await adminService.updatePlatform(req.params.id, req.body));
}

export async function deletePlatform(req, res) {
  await adminService.deletePlatform(req.params.id);
  res.status(204).end();
}

// --- разработчики и издатели ---------------------------------------------

export function companyHandlers(kind) {
  return {
    list: async (req, res) => {
      const pagination = parsePagination(req.query, ADMIN_PAGINATION);
      res.status(200).json(await adminService.listCompanies(kind, req.query, pagination));
    },
    get: async (req, res) => {
      res.status(200).json(await adminService.getCompany(kind, req.params.id));
    },
    create: async (req, res) => {
      res.status(201).json(await adminService.createCompany(kind, req.body));
    },
    update: async (req, res) => {
      res
        .status(200)
        .json(await adminService.updateCompany(kind, req.params.id, req.body));
    },
    remove: async (req, res) => {
      await adminService.deleteCompany(kind, req.params.id);
      res.status(204).end();
    },
  };
}

// --- пользователи ---------------------------------------------------------

export async function listUsers(req, res) {
  const pagination = parsePagination(req.query, ADMIN_PAGINATION);
  res.status(200).json(await adminService.listUsers(req.query, pagination));
}

export async function setUserRole(req, res) {
  res
    .status(200)
    .json(await adminService.setUserRole(req.params.id, req.body.role, req.user));
}

export async function deleteUser(req, res) {
  await adminService.deleteUser(req.params.id, req.user);
  res.status(204).end();
}

export default {
  summary,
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
  companyHandlers,
  listUsers,
  setUserRole,
  deleteUser,
};
