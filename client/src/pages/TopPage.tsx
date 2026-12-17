import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { GameCard } from '../api/types';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ArrowRightIcon } from '../components/ui/Icons';
import { RowsSkeleton, Skeleton } from '../components/ui/Skeleton';
import { Stars } from '../components/ui/Stars';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatRating, initial, reviewsLabel } from '../lib/format';
import { parsePositiveInt } from '../lib/query';

function PodiumCard({ game, place }: { game: GameCard; place: number }) {
  return (
    <Link to={`/game/${game.slug}`} className={`podium podium--${place}`}>
      <span className="podium__bg">
        {game.coverUrl ? (
          <img src={game.coverUrl} alt={`Обложка игры ${game.title}`} width={300} height={400} loading="lazy" />
        ) : (
          <span className="cover-fallback" aria-hidden="true">{initial(game.title)}</span>
        )}
      </span>
      <span className="podium__num">{place}</span>
      <span className="podium__info">
        <span className="podium__title">{game.title}</span>
        <span className="podium__meta">{game.year}{game.genres[0] ? ` · ${game.genres[0].name}` : ''}</span>
        <span className="podium__rating">★ {formatRating(game.rating)}</span>
      </span>
    </Link>
  );
}

export function TopPage() {
  useDocumentTitle('Топ-10 игр — NEON VAULT');
  const [searchParams, setSearchParams] = useSearchParams();
  const genre = parsePositiveInt(searchParams.get('genre'));

  const topQuery = useQuery({ queryKey: qk.top(genre), queryFn: () => catalogApi.top(genre) });
  const metaQuery = useQuery({ queryKey: qk.filters, queryFn: catalogApi.filters, staleTime: 5 * 60_000 });

  const items = topQuery.data?.items ?? [];
  const podium = items.slice(0, 3);
  const rest = items.slice(3);

  const selectGenre = (id?: number) => {
    const params = new URLSearchParams();
    if (id) params.set('genre', String(id));
    setSearchParams(params);
  };

  return (
    <div className="container page top-page">
      <h1 className="page__title">Топ-10 игр по рейтингу</h1>
      <p className="page__lead">
        Средняя оценка опубликованных отзывов. При равных оценках выше игра с большим числом отзывов, затем — с более поздней датой выхода.
      </p>

      <div className="genre-chips" role="group" aria-label="Фильтр по жанру">
        <button
          type="button"
          className={`chip chip--static${!genre ? ' is-active' : ''}`}
          aria-pressed={!genre}
          onClick={() => selectGenre()}
        >
          Все
        </button>
        {(metaQuery.data?.genres ?? []).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`chip chip--static${genre === item.id ? ' is-active' : ''}`}
            aria-pressed={genre === item.id}
            onClick={() => selectGenre(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>

      {topQuery.isLoading && (
        <>
          <div className="podium-grid">
            {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} height={340} radius={22} />)}
          </div>
          <RowsSkeleton />
        </>
      )}

      {topQuery.isError && <ErrorState onRetry={() => void topQuery.refetch()} />}

      {!topQuery.isLoading && !topQuery.isError && items.length === 0 && (
        <EmptyState
          title="В этом жанре пока нет игр"
          text="Выберите другой жанр."
          action={<button type="button" className="btn btn--lime" onClick={() => selectGenre()}>Весь топ-10</button>}
        />
      )}

      {items.length > 0 && (
        <>
          <div className="podium-grid">
            {podium.map((game, index) => (
              <PodiumCard key={game.id} game={game} place={index + 1} />
            ))}
          </div>

          {rest.length > 0 && (
            <ol className="rank-list">
              {rest.map((game, index) => (
                <li key={game.id}>
                  <Link to={`/game/${game.slug}`} className="rank-row">
                    <span className="rank-row__num">{index + 4}</span>
                    <span className="rank-row__cover">
                      {game.coverUrl ? (
                        <img src={game.coverUrl} alt="" width={44} height={58} loading="lazy" />
                      ) : (
                        <span className="cover-fallback" aria-hidden="true">{initial(game.title)}</span>
                      )}
                    </span>
                    <span className="rank-row__main">
                      <span className="rank-row__title">{game.title}</span>
                      <span className="rank-row__meta">
                        {game.year}
                        {game.genres[0] ? ` · ${game.genres[0].name}` : ''}
                      </span>
                    </span>
                    <span className="rank-row__rating">
                      <Stars rating={game.rating} size={13} />
                      <span>{formatRating(game.rating)}</span>
                    </span>
                    <span className="rank-row__reviews">{reviewsLabel(game.reviewsCount)}</span>
                    <ArrowRightIcon size={18} className="rank-row__arrow" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      <section className="cta-strip">
        <p className="cta-strip__text">Не нашли игру?</p>
        <Link className="btn btn--lime" to="/catalog">Открыть каталог</Link>
      </section>
    </div>
  );
}
