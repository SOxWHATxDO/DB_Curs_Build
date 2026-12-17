/**
 * HTTP-слой отзывов.
 */
import { AppError } from '../utils/AppError.js';
import { parseId } from '../utils/filters.js';
import * as reviewsService from '../services/reviews.service.js';

function reviewId(value) {
  const id = parseId(value);
  if (id === null) throw AppError.notFound('Отзыв не найден');
  return id;
}

export async function create(req, res) {
  const data = await reviewsService.createReview(req.params.id, req.user, req.body);
  res.status(201).json(data);
}

export async function update(req, res) {
  const data = await reviewsService.updateReview(reviewId(req.params.id), req.user, req.body);
  res.status(200).json(data);
}

export async function remove(req, res) {
  await reviewsService.deleteReview(reviewId(req.params.id), req.user);
  res.status(204).end();
}

export default { create, update, remove };
