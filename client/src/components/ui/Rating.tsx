import { formatRating, reviewsLabel } from '../../lib/format';
import { Stars } from './Stars';
import { StarIcon } from './Icons';

type RatingProps = {
  rating: number;
  reviewsCount?: number;
  variant?: 'large' | 'compact';
};

/** Единственная шкала проекта: среднее опубликованных отзывов, 0–5. */
export function Rating({ rating, reviewsCount = 0, variant = 'large' }: RatingProps) {
  if (variant === 'compact') {
    return (
      <span className="rating rating--compact" aria-label={reviewsCount ? `Рейтинг ${formatRating(rating)} из 5, ${reviewsLabel(reviewsCount)}` : 'Пока нет оценок'}>
        <StarIcon size={14} filled />
        <span>{formatRating(rating)}</span>
      </span>
    );
  }

  if (!rating) {
    return (
      <div className="rating rating--large">
        <span className="rating__empty">Пока нет оценок</span>
      </div>
    );
  }

  return (
    <div className="rating rating--large">
      <span className="rating__value">{formatRating(rating)}</span>
      <span className="rating__scale">/5</span>
      <span className="rating__stars">
        <Stars rating={rating} size={16} />
      </span>
      <span className="rating__count">{reviewsLabel(reviewsCount)}</span>
    </div>
  );
}
