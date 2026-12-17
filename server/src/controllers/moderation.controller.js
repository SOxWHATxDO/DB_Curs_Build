/**
 * HTTP-слой модерации.
 */
import { AppError } from '../utils/AppError.js';
import { parseId } from '../utils/filters.js';
import { parsePagination } from '../utils/pagination.js';
import * as moderationService from '../services/moderation.service.js';

function reviewId(value) {
  const id = parseId(value);
  if (id === null) throw AppError.notFound('Отзыв не найден');
  return id;
}

export async function list(req, res) {
  const pagination = parsePagination(req.query, { defaultPerPage: 20 });
  res
    .status(200)
    .json(await moderationService.listReviews(req.query, req.user, pagination));
}

export async function hide(req, res) {
  res
    .status(200)
    .json(await moderationService.hideReview(reviewId(req.params.id), req.user, req.body));
}

export async function restore(req, res) {
  res
    .status(200)
    .json(await moderationService.restoreReview(reviewId(req.params.id), req.user));
}

export default { list, hide, restore };
