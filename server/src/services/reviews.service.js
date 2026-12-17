/**
 * Бизнес-правила отзывов (§9.1, §9.2).
 *
 * Пересчёт рейтинга делает триггер reviews_recalc_rating в той же транзакции.
 * Ручного UPDATE games.rating здесь нет — иначе рейтинг считался бы дважды.
 */
import { withTransaction } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import * as gamesRepo from '../repositories/games.repository.js';
import * as reviewsRepo from '../repositories/reviews.repository.js';

/**
 * POST /api/games/:id/reviews.
 * @returns {Promise<{ review: object, game: { id: number, rating: number, reviewsCount: number } }>}
 */
export function createReview(gameKey, user, { rating, text }) {
  return withTransaction(async (client) => {
    // Блокировка строки игры сериализует одновременные отзывы и пересчёт.
    const game = await gamesRepo.lockGameByKey(gameKey, client);
    if (!game) throw AppError.notFound('Игра не найдена');

    const existing = await reviewsRepo.findByGameAndUser(game.id, user.id, user, client);
    if (existing) {
      throw new AppError(409, 'REVIEW_EXISTS', 'Вы уже оставили отзыв к этой игре');
    }

    let reviewId;
    try {
      reviewId = await reviewsRepo.create(
        { gameId: game.id, userId: user.id, rating, text },
        client,
      );
    } catch (error) {
      if (error?.code === '23505') {
        throw new AppError(409, 'REVIEW_EXISTS', 'Вы уже оставили отзыв к этой игре');
      }
      throw error;
    }

    const review = await reviewsRepo.findById(reviewId, user, client);
    const gameRating = await gamesRepo.getGameRating(game.id, client);

    return { review, game: gameRating };
  });
}

/** PATCH /api/reviews/:id — только автор. */
export function updateReview(reviewId, user, patch) {
  return withTransaction(async (client) => {
    const row = await reviewsRepo.lockReview(reviewId, client);
    if (!row) throw AppError.notFound('Отзыв не найден');
    if (row.user_id !== user.id) {
      throw AppError.forbidden('Можно изменять только свой отзыв');
    }

    await reviewsRepo.update(reviewId, patch, client);
    const review = await reviewsRepo.findById(reviewId, user, client);
    return { review };
  });
}

/** DELETE /api/reviews/:id — только автор; триггер пересчитает рейтинг. */
export function deleteReview(reviewId, user) {
  return withTransaction(async (client) => {
    const row = await reviewsRepo.lockReview(reviewId, client);
    if (!row) throw AppError.notFound('Отзыв не найден');
    if (row.user_id !== user.id) {
      throw AppError.forbidden('Можно удалять только свой отзыв');
    }
    await reviewsRepo.remove(reviewId, client);
  });
}

/** GET /api/users/me/reviews — опубликованные и скрытые. */
export async function listMyReviews(userId) {
  const items = await reviewsRepo.listForUser(userId);
  return { items };
}

export default { createReview, updateReview, deleteReview, listMyReviews };
