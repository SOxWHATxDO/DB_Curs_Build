import { Link } from 'react-router-dom';
import type { Review } from '../../api/types';
import { formatDate, formatRating } from '../../lib/format';
import { Stars } from '../ui/Stars';
import { PencilIcon, TrashIcon } from '../ui/Icons';

type ReviewCardProps = {
  review: Review;
  showGame?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onHide?: () => void;
  onRestore?: () => void;
};

export function ReviewCard({ review, showGame, onEdit, onDelete, onHide, onRestore }: ReviewCardProps) {
  return (
    <article className={`review${review.status === 'hidden' ? ' review--hidden' : ''}`}>
      <header className="review__head">
        <span className="review__avatar">
          {review.author.avatar ? (
            <img src={review.author.avatar} alt="" width={40} height={40} loading="lazy" />
          ) : (
            <span className="avatar-fallback" aria-hidden="true">{review.author.login.charAt(0)}</span>
          )}
        </span>

        <div className="review__who">
          <span className="review__author">{review.author.login}</span>
          <span className="review__date">{formatDate(review.publishedAt)}</span>
        </div>

        <div className="review__score">
          <Stars rating={review.rating} size={14} />
          <span className="review__value">{formatRating(review.rating)}</span>
        </div>
      </header>

      {showGame && (
        <p className="review__game">
          <Link to={`/game/${review.game.slug}`}>{review.game.title}</Link>
        </p>
      )}

      <p className="review__text">{review.text}</p>

      {(review.status === 'hidden' || review.isOwn || review.canModerate) && (
        <footer className="review__foot">
          {review.status === 'hidden' && (
            <span className="status status--hidden">Скрыт</span>
          )}
          {review.status === 'hidden' && review.moderationReason && (
            <span className="review__reason">Причина: {review.moderationReason}</span>
          )}

          <span className="review__actions">
            {onEdit && (
              <button type="button" className="btn btn--ghost btn--xs" onClick={onEdit}>
                <PencilIcon size={14} />
                Изменить
              </button>
            )}
            {onDelete && (
              <button type="button" className="btn btn--danger btn--xs" onClick={onDelete}>
                <TrashIcon size={14} />
                Удалить
              </button>
            )}
            {onHide && review.status === 'published' && (
              <button type="button" className="btn btn--ghost btn--xs" onClick={onHide}>
                Скрыть
              </button>
            )}
            {onRestore && review.status === 'hidden' && (
              <button type="button" className="btn btn--ghost btn--xs" onClick={onRestore}>
                Восстановить
              </button>
            )}
          </span>
        </footer>
      )}
    </article>
  );
}
