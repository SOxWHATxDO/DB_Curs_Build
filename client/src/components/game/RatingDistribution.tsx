import { formatNumber, formatPercent } from '../../lib/format';
import { RATING_VALUES } from '../../lib/constants';

type RatingDistributionProps = {
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
};

export function RatingDistribution({ distribution }: RatingDistributionProps) {
  const total = RATING_VALUES.reduce((sum, value) => sum + (distribution[String(value) as keyof typeof distribution] ?? 0), 0);

  return (
    <div className="distribution">
      {RATING_VALUES.map((value) => {
        const count = distribution[String(value) as keyof typeof distribution] ?? 0;
        return (
          <div className="distribution__row" key={value}>
            <span className="distribution__label">{value}</span>
            <span className="distribution__bar">
              <span className="distribution__fill" style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
            </span>
            <span className="distribution__count">{formatNumber(count)}</span>
            <span className="distribution__percent">{formatPercent(count, total)}</span>
          </div>
        );
      })}
      <p className="distribution__note">Средняя оценка опубликованных отзывов</p>
    </div>
  );
}
