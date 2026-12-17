import { StarIcon } from './Icons';

type StarsProps = {
  rating: number;
  size?: number;
};

/** Пять звёзд с частичной заливкой по рейтингу 0–5. */
export function Stars({ rating, size = 14 }: StarsProps) {
  const percent = Math.max(0, Math.min(5, rating)) / 5 * 100;
  const stars = [0, 1, 2, 3, 4];

  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={`Оценка ${rating.toFixed(1)} из 5`}>
      <span className="stars__row" aria-hidden="true">
        {stars.map((star) => (
          <StarIcon key={star} size={size} />
        ))}
      </span>
      <span className="stars__fill" style={{ width: `${percent}%` }} aria-hidden="true">
        {stars.map((star) => (
          <StarIcon key={star} size={size} filled />
        ))}
      </span>
    </span>
  );
}
