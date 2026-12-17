import { Link } from 'react-router-dom';
import type { GameCard as GameCardType } from '../../api/types';
import { formatRating, initial } from '../../lib/format';

type GameCardProps = {
  game: GameCardType;
  rank?: number;
};

export function GameCard({ game, rank }: GameCardProps) {
  const genre = game.genres[0]?.name;

  return (
    <Link to={`/game/${game.slug}`} className="game-card">
      <span className="game-card__cover">
        {game.coverUrl ? (
          <img
            src={game.coverUrl}
            alt={`Обложка игры ${game.title}`}
            width={300}
            height={400}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="cover-fallback" aria-hidden="true">{initial(game.title)}</span>
        )}
        {typeof rank === 'number' && <span className="game-card__rank">{String(rank).padStart(2, '0')}</span>}
      </span>

      <span className="game-card__title">{game.title}</span>

      <span className="game-card__meta">
        <span className="game-card__meta-text">
          {game.year}
          {genre ? ` · ${genre}` : ''}
        </span>
        <span className="game-card__rating" aria-label={`Рейтинг ${formatRating(game.rating)} из 5`}>
          <span aria-hidden="true">★</span> {formatRating(game.rating)}
        </span>
      </span>
    </Link>
  );
}
