import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { catalogApi, reviewsApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { Review, ReviewSort } from '../api/types';
import { GameCard } from '../components/game/GameCard';
import { RatingDistribution } from '../components/game/RatingDistribution';
import { RequirementsTable } from '../components/game/RequirementsTable';
import { ReviewCard } from '../components/game/ReviewCard';
import { ReviewForm } from '../components/game/ReviewForm';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PlayIcon } from '../components/ui/Icons';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Pagination } from '../components/ui/Pagination';
import { Rating } from '../components/ui/Rating';
import { ReviewsSkeleton, Skeleton } from '../components/ui/Skeleton';
import { Tabs } from '../components/ui/Tabs';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../hooks/useToast';
import { useUI } from '../hooks/useUI';
import { REVIEWS_PAGE_SIZE, REVIEW_SORT_OPTIONS } from '../lib/constants';
import { formatDate, initial, reviewsLabel, truncate } from '../lib/format';
import type { FieldErrors } from '../lib/validation';
import { validateReview } from '../lib/validation';

type TabId = 'overview' | 'scores' | 'reviews' | 'requirements';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Обзор' },
  { id: 'scores', label: 'Оценки' },
  { id: 'reviews', label: 'Отзывы' },
  { id: 'requirements', label: 'Требования' },
];

function GameSkeleton() {
  return (
    <div className="container page" aria-busy="true">
      <Skeleton width={280} height={16} />
      <div style={{ height: 28 }} />
      <div className="game-hero">
        <Skeleton width={300} height={400} radius={20} />
        <div className="game-hero__info">
          <Skeleton width="70%" height={52} />
          <Skeleton width="45%" height={16} />
          <Skeleton width="100%" height={80} />
          <Skeleton width={220} height={48} radius={12} />
        </div>
      </div>
    </div>
  );
}

export function GamePage() {
  const { key = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { openAuth, openTrailer } = useUI();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const tabParam = searchParams.get('tab');
  const tab: TabId = TABS.some((item) => item.id === tabParam) ? (tabParam as TabId) : 'overview';
  const writeFromUrl = searchParams.get('write') === '1';

  const [reviewSort, setReviewSort] = useState<ReviewSort>('newest');
  const [reviewPage, setReviewPage] = useState(1);
  const [editing, setEditing] = useState<Review | null>(null);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const reviewsRef = useRef<HTMLElement>(null);

  const gameQuery = useQuery({
    queryKey: qk.game(key),
    queryFn: () => catalogApi.game(key),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });

  const game = gameQuery.data;
  useDocumentTitle(game ? `${game.title} — NEON VAULT` : 'Игра не найдена — NEON VAULT');

  const reviewsQuery = useQuery({
    queryKey: qk.reviews(key, { sort: reviewSort, page: reviewPage }),
    queryFn: () => catalogApi.reviews(key, { sort: reviewSort, page: reviewPage, perPage: REVIEWS_PAGE_SIZE }),
    enabled: Boolean(game) && tab === 'reviews',
  });

  const similarQuery = useQuery({
    queryKey: qk.similar(key),
    queryFn: () => catalogApi.similar(key),
    enabled: Boolean(game),
  });

  const writeOpen = writeFromUrl && Boolean(user);
  const myReview = game?.myReview ?? null;

  useEffect(() => {
    if (!writeFromUrl) setEditing(null);
  }, [writeFromUrl]);

  // Переход из профиля по ссылке ?write=1 сразу открывает форму с текущим отзывом.
  useEffect(() => {
    if (writeOpen && !editing && myReview) setEditing(myReview);
  }, [writeOpen, editing, myReview]);

  useEffect(() => {
    if (!writeOpen) return;
    const timer = window.setTimeout(() => {
      reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [writeOpen]);

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    params.delete('write');
    setSearchParams(params, { replace: true });
  };

  const setWrite = (open: boolean) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', 'reviews');
    if (open) params.set('write', '1');
    else params.delete('write');
    setSearchParams(params, { replace: !open });
    if (!open) {
      setEditing(null);
      setFormErrors({});
    }
  };

  const startWrite = () => {
    if (!user) {
      openAuth('login', () => setWrite(true));
      return;
    }
    setEditing(null);
    setFormErrors({});
    setWrite(true);
  };

  const startEdit = (review: Review) => {
    setEditing(review);
    setFormErrors({});
    setWrite(true);
  };

  const refreshGameData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: qk.game(key) }),
      queryClient.invalidateQueries({ queryKey: ['reviews', key] }),
      queryClient.invalidateQueries({ queryKey: qk.home }),
      queryClient.invalidateQueries({ queryKey: ['top'] }),
      queryClient.invalidateQueries({ queryKey: qk.myReviews }),
      queryClient.invalidateQueries({ queryKey: ['moderation'] }),
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
    ]);
  };

  const submitReview = async (values: { rating: number; text: string }) => {
    const local = validateReview(values);
    if (Object.keys(local).length > 0) {
      setFormErrors(local);
      return;
    }
    if (!game) return;

    setBusy(true);
    setFormErrors({});
    try {
      if (editing) {
        await reviewsApi.update(editing.id, values);
        notify('Отзыв обновлён');
      } else {
        await reviewsApi.create(game.id, values);
        notify('Отзыв опубликован');
      }
      setWrite(false);
      await refreshGameData();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'REVIEW_EXISTS') {
          notify('Вы уже оставили отзыв к этой игре', 'info');
        } else if (error.fields) {
          setFormErrors(error.fields);
        } else {
          notify(error.message, 'error');
        }
      } else {
        notify('Не удалось сохранить. Попробуйте ещё раз', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const deleteReview = async () => {
    if (!deleteTarget) return;
    try {
      await reviewsApi.remove(deleteTarget.id);
      notify('Отзыв удалён');
      setDeleteTarget(null);
      setWrite(false);
      await refreshGameData();
    } catch {
      notify('Не удалось удалить отзыв', 'error');
    }
  };

  const platformsLine = useMemo(
    () => game?.platforms.map((item) => item.name).join(', ') ?? '',
    [game],
  );

  if (gameQuery.isLoading) return <GameSkeleton />;

  if (gameQuery.isError) {
    const notFound = gameQuery.error instanceof ApiError && gameQuery.error.status === 404;
    return (
      <div className="container page">
        {notFound ? (
          <EmptyState
            title="Игра не найдена"
            text="Возможно, ссылка устарела или игру удалили."
            action={<Link className="btn btn--lime" to="/catalog">В каталог</Link>}
          />
        ) : (
          <ErrorState onRetry={() => void gameQuery.refetch()} />
        )}
      </div>
    );
  }

  if (!game) return null;

  const reviews = reviewsQuery.data?.items ?? [];

  return (
    <div className="container page game-page">
      <nav className="breadcrumbs" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link>
        <span aria-hidden="true">/</span>
        <Link to="/catalog">Каталог</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{game.title}</span>
      </nav>

      <section className="game-hero" aria-labelledby="game-title">
        <div className="game-hero__cover">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt={`Обложка игры ${game.title}`}
              width={300}
              height={400}
              fetchPriority="high"
            />
          ) : (
            <span className="cover-fallback cover-fallback--lg" aria-hidden="true">{initial(game.title)}</span>
          )}
        </div>

        <div className="game-hero__info">
          <h1 className="game-hero__title" id="game-title">{game.title}</h1>
          <p className="game-hero__meta">
            {game.year} · <Link to={`/developer/${game.developer.id}`}>{game.developer.name}</Link>
            {platformsLine ? ` · ${platformsLine}` : ''}
          </p>

          <Rating rating={game.rating} reviewsCount={game.reviewsCount} />

          <p className="game-hero__desc">{truncate(game.description, 320)}</p>

          <div className="game-hero__actions">
            {game.trailerUrl && (
              <button type="button" className="btn btn--lime" onClick={() => openTrailer(game.trailerUrl!)}>
                <PlayIcon size={16} />
                Смотреть трейлер
              </button>
            )}
            {myReview ? (
              <button type="button" className="btn btn--ghost" onClick={() => startEdit(myReview)}>
                Ваш отзыв
              </button>
            ) : (
              <button type="button" className="btn btn--ghost" onClick={startWrite}>
                Написать отзыв
              </button>
            )}
            <Link className="btn btn--ghost" to={`/developer/${game.developer.id}`}>
              Все игры студии
            </Link>
          </div>
        </div>
      </section>

      <div className="game-layout">
        <div className="game-main">
          <Tabs
            items={TABS.map((item) =>
              item.id === 'reviews' ? { ...item, count: game.reviewsCount } : item,
            )}
            value={tab}
            onChange={setTab}
            ariaLabel="Разделы игры"
          />

          <div className="game-panel" role="tabpanel">
            {tab === 'overview' && (
              <div className="game-overview">
                {game.description.split('\n').filter(Boolean).map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
            )}

            {tab === 'scores' && (
              <div className="scores">
                {game.reviewsCount === 0 ? (
                  <EmptyState
                    title="Пока нет отзывов"
                    text="Станьте первым, кто оценит игру."
                    action={<button type="button" className="btn btn--lime" onClick={startWrite}>Написать отзыв</button>}
                  />
                ) : (
                  <>
                    <div className="scores__summary">
                      <Rating rating={game.rating} reviewsCount={game.reviewsCount} />
                    </div>
                    <RatingDistribution distribution={game.ratingDistribution} />
                  </>
                )}
              </div>
            )}

            {tab === 'reviews' && (
              <section className="reviews" ref={reviewsRef} aria-label="Отзывы">
                <div className="reviews__head">
                  <h2 className="reviews__title">{reviewsLabel(game.reviewsCount)}</h2>
                  <label className="reviews__sort">
                    <span className="sr-only">Сортировка отзывов</span>
                    <select
                      className="input select"
                      value={reviewSort}
                      onChange={(event) => {
                        setReviewSort(event.target.value as ReviewSort);
                        setReviewPage(1);
                      }}
                    >
                      {REVIEW_SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {writeOpen && (
                  <div className="reviews__form">
                    <h3 className="reviews__form-title">{editing ? 'Изменить отзыв' : 'Новый отзыв'}</h3>
                    <ReviewForm
                      key={editing?.id ?? 'new'}
                      initial={editing ? { rating: editing.rating, text: editing.text } : undefined}
                      submitLabel={editing ? 'Сохранить' : 'Опубликовать'}
                      busy={busy}
                      errors={formErrors}
                      onSubmit={submitReview}
                      onCancel={() => setWrite(false)}
                    />
                  </div>
                )}

                {!writeOpen && !myReview && (
                  <div className="reviews__cta">
                    <p>Оцените игру и расскажите, что думаете.</p>
                    <button type="button" className="btn btn--lime" onClick={startWrite}>Написать отзыв</button>
                  </div>
                )}

                {!writeOpen && myReview && (
                  <div className="reviews__own">
                    <h3 className="reviews__form-title">Ваш отзыв</h3>
                    <ReviewCard
                      review={myReview}
                      onEdit={() => startEdit(myReview)}
                      onDelete={() => setDeleteTarget(myReview)}
                    />
                  </div>
                )}

                {reviewsQuery.isLoading && <ReviewsSkeleton />}

                {reviewsQuery.isError && <ErrorState onRetry={() => void reviewsQuery.refetch()} />}

                {!reviewsQuery.isLoading && !reviewsQuery.isError && reviews.length === 0 && (
                  <EmptyState
                    title="Пока нет отзывов"
                    text="Станьте первым, кто оценит игру."
                    action={<button type="button" className="btn btn--lime" onClick={startWrite}>Написать отзыв</button>}
                  />
                )}

                <div className="review-list">
                  {reviews
                    .filter((review) => review.id !== myReview?.id)
                    .map((review) => (
                      <ReviewCard key={review.id} review={review} />
                    ))}
                </div>

                {reviewsQuery.data && reviewsQuery.data.totalPages > 1 && (
                  <Pagination
                    page={reviewsQuery.data.page}
                    totalPages={reviewsQuery.data.totalPages}
                    onChange={setReviewPage}
                  />
                )}
              </section>
            )}

            {tab === 'requirements' && <RequirementsTable requirements={game.requirements} />}
          </div>
        </div>

        <aside className="game-sidebar" aria-label="Сведения об игре">
          <dl className="facts">
            <div className="facts__row">
              <dt>Издатель</dt>
              <dd><Link to={`/publisher/${game.publisher.id}`}>{game.publisher.name}</Link></dd>
            </div>
            <div className="facts__row">
              <dt>Дата выхода</dt>
              <dd>{formatDate(game.releaseDate)}</dd>
            </div>
            <div className="facts__row">
              <dt>Жанры</dt>
              <dd className="facts__links">
                {game.genres.map((genre) => (
                  <Link key={genre.id} to={`/catalog?genre=${genre.id}`}>{genre.name}</Link>
                ))}
              </dd>
            </div>
            <div className="facts__row">
              <dt>Платформы</dt>
              <dd className="facts__links">
                {game.platforms.map((platform) => (
                  <Link key={platform.id} to={`/catalog?platform=${platform.id}`}>{platform.name}</Link>
                ))}
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      {similarQuery.data && similarQuery.data.items.length > 0 && (
        <section className="section" aria-labelledby="similar-title">
          <h2 className="section-head__title" id="similar-title">Похожие игры</h2>
          <div className="game-grid">
            {similarQuery.data.items.map((item) => (
              <GameCard key={item.id} game={item} />
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить отзыв?"
        text="Это действие нельзя отменить."
        confirmLabel="Удалить"
        onConfirm={deleteReview}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
