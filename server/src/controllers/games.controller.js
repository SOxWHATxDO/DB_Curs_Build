/**
 * HTTP-слой публичного каталога.
 */
import { parsePagination } from '../utils/pagination.js';
import * as gamesService from '../services/games.service.js';

export async function home(req, res) {
  res.status(200).json(await gamesService.getHome());
}

export async function list(req, res) {
  const pagination = parsePagination(req.query);
  res.status(200).json(await gamesService.listCatalog(req.query, pagination));
}

export async function detail(req, res) {
  res.status(200).json(await gamesService.getGame(req.params.key, req.user));
}

export async function reviews(req, res) {
  const pagination = parsePagination(req.query, { defaultPerPage: 10 });
  res
    .status(200)
    .json(
      await gamesService.getGameReviews(req.params.key, req.query, req.user, pagination),
    );
}

export async function similar(req, res) {
  res.status(200).json(await gamesService.getSimilarGames(req.params.key));
}

export async function top(req, res) {
  res.status(200).json(await gamesService.getTop(req.query));
}

export async function releases(req, res) {
  if (String(req.query.format ?? '').toLowerCase() === 'csv') {
    const { csv, fileName } = await gamesService.getReleasesCsv(req.query);
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="${fileName}"`);
    res.status(200).send(csv);
    return;
  }

  res.status(200).json(await gamesService.getReleases(req.query));
}

export async function developer(req, res) {
  res.status(200).json(await gamesService.getCompany('developer', req.params.id));
}

export async function publisher(req, res) {
  res.status(200).json(await gamesService.getCompany('publisher', req.params.id));
}

export async function suggest(req, res) {
  res.status(200).json(await gamesService.suggest(req.query));
}

export default { home, list, detail, reviews, similar, top, releases, developer, publisher, suggest };
