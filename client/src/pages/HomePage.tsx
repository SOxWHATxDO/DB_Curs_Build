import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { GameCard } from '../components/game/GameCard';
import { GameGrid } from '../components/game/GameGrid';
import { GameRail } from '../components/game/GameRail';
import { SearchBox } from '../components/layout/SearchBox';
import { SectionHead } from '../components/layout/SectionHead';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PlayIcon } from '../components/ui/Icons';
import { Rating } from '../components/ui/Rating';
import { GameGridSkeleton, Skeleton } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useUI } from '../hooks/useUI';
import { gamesLabel, truncate } from '../lib/format';

function HomeSkeleton() {
  return (
    <div className="container page">
      <Skeleton height={64} radius={16} />
      <div style={{ height: 24 }} />
      <Skeleton height={560} radius={26} />
      <div style={{ height: 56 }} />
      <GameGridSkeleton count={4} />
    </div>
  );
}

export function HomePage() {
  useDocumentTitle('NEON VAULT — каталог видеоигр');
  const { openTrailer } = useUI();
  const homeQuery = useQuery({ queryKey: qk.home, queryFn: catalogApi.home });

  if (homeQuery.isLoading) return <HomeSkeleton />;

  if (homeQuery.isError) {
    return (
      <div className="container page">
        <ErrorState onRetry={() => void homeQuery.refetch()} />
      </div>
    );
  }

  const data = homeQuery.data;
  const featured = data?.featured ?? null;
  const isEmpty = !featured && !data?.top.length && !data?.new.length && !data?.discussed.length;

  return (
    <div className="container page home-page">
      <section className="home-search" aria-label="Поиск игр">
        <SearchBox variant="hero" />
      </section>

      {!featured && <h1 className="page__title">NEON VAULT</h1>}

      {isEmpty && (
        <EmptyState
          title="Пока нет игр"
          text="Каталог скоро наполнится."
          action={<button type="button" className="btn btn--lime" onClick={() => void homeQuery.refetch()}>Обновить</button>}
        />
      )}

      {featured && (
        <section className="hero" aria-labelledby="featured-title">
          {featured.coverUrl && (
            <div className="hero__bg" style={{ backgroundImage: `url(${featured.coverUrl})` }} aria-hidden="true" />
          )}
          <div className="hero__shade" aria-hidden="true" />

          <div className="hero__content">
            <h1 className="hero__title" id="featured-title">{featured.title}</h1>
            <p className="hero__meta">
              {featured.year}
              {featured.genres[0] ? ` · ${featured.genres[0].name}` : ''}
              {featured.platforms.length ? ` · ${featured.platforms.slice(0, 3).map((item) => item.name).join(', ')}` : ''}
            </p>
            <p className="hero__desc">{truncate(featured.description, 240)}</p>
            <Rating rating={featured.rating} reviewsCount={featured.reviewsCount} />
            <div className="hero__actions">
              {featured.trailerUrl && (
                <button type="button" className="btn btn--lime btn--lg" onClick={() => openTrailer(featured.trailerUrl!)}>
                  <PlayIcon size={18} />
                  Смотреть трейлер
                </button>
              )}
              <Link className="btn btn--ghost btn--lg" to={`/game/${featured.slug}`}>
                Страница игры
              </Link>
            </div>
          </div>
        </section>
      )}

      {data && data.top.length > 0 && (
        <section className="section" aria-labelledby="top-title">
          <SectionHead
            id="top-title"
            title="Топ-10 по рейтингу"
            action={<Link className="link-arrow" to="/top">Весь топ-10</Link>}
          />
          <GameRail label="Топ-10 игр">
            {data.top.map((game, index) => (
              <div className="rail__item" key={game.id}>
                <GameCard game={game} rank={index + 1} />
              </div>
            ))}
          </GameRail>
        </section>
      )}

      {data && data.new.length > 0 && (
        <section className="section" aria-labelledby="new-title">
          <SectionHead
            id="new-title"
            title="Новинки"
            action={<Link className="link-arrow" to="/catalog?sort=newest">Каталог</Link>}
          />
          <GameGrid games={data.new} />
        </section>
      )}

      {data && data.discussed.length > 0 && (
        <section className="section" aria-labelledby="discussed-title">
          <SectionHead
            id="discussed-title"
            title="Обсуждаемые"
            action={<Link className="link-arrow" to="/catalog?sort=reviews">Каталог</Link>}
          />
          <GameGrid games={data.discussed} />
        </section>
      )}

      {data && data.genres.length > 0 && (
        <section className="section" aria-labelledby="genres-title">
          <SectionHead id="genres-title" title="Жанры" />
          <div className="genre-grid">
            {data.genres.map((genre) => (
              <Link key={genre.id} to={`/catalog?genre=${genre.id}`} className="genre-tile">
                <span className="genre-tile__name">{genre.name}</span>
                <span className="genre-tile__count">{gamesLabel(genre.gamesCount)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="releases-strip" aria-labelledby="releases-title">
        <div className="releases-strip__text">
          <h2 className="releases-strip__title" id="releases-title">Хронология релизов</h2>
          <p className="releases-strip__desc">Все игры каталога, сгруппированные по годам выхода.</p>
        </div>
        <Link className="btn btn--ghost" to="/releases">Смотреть релизы</Link>
      </section>
    </div>
  );
}
