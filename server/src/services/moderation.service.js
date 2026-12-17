/**
 * Модерация отзывов (§9.3). Пересчёт рейтинга — триггер в той же транзакции.
 */
import { withTransaction } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { parseEnum, normalizeSearchText } from '../utils/filters.js';
import { paginated } from '../utils/pagination.js';
import * as reviewsRepo from '../repositories/reviews.repository.js';

const STATUSES = ['published', 'hidden', 'all'];

/** GET /api/moderation/reviews. */
export async function listReviews(query, user, pagination) {
  const status = parseEnum(query.status, STATUSES, 'all');
  const q = normalizeSearchText(query.q) || null;
  const { items, total } = await reviewsRepo.listForModeration(
    { status, q, ...pagination },
    user,
  );
  return paginated(items, total, pagination.page, pagination.perPage);
}

/** POST /api/moderation/reviews/:id/hide — с причиной 3–300 символов. */
export function hideReview(reviewId, user, { reason }) {
  return withTransaction(async (client) => {
    const row = await reviewsRepo.lockReview(reviewId, client);
    if (!row) throw AppError.notFound('Отзыв не найден');
    if (row.status === 'hidden') {
      throw AppError.conflict('Отзыв уже скрыт');
    }

    await reviewsRepo.hide(reviewId, { reason, moderatorId: user.id }, client);
    const review = await reviewsRepo.findById(reviewId, user, client);
    return { review };
  });
}

/** POST /api/moderation/reviews/:id/restore — очищает причину и модератора. */
export function restoreReview(reviewId, user) {
  return withTransaction(async (client) => {
    const row = await reviewsRepo.lockReview(reviewId, client);
    if (!row) throw AppError.notFound('Отзыв не найден');
    if (row.status === 'published') {
      throw AppError.conflict('Отзыв уже опубликован');
    }

    await reviewsRepo.restore(reviewId, client);
    const review = await reviewsRepo.findById(reviewId, user, client);
    return { review };
  });
}

export default { listReviews, hideReview, restoreReview };
