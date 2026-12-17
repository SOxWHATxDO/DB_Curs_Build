import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { moderationApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { ModerationRow } from '../api/types';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ReviewsSkeleton } from '../components/ui/Skeleton';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../hooks/useToast';
import { MODERATION_REASONS } from '../lib/constants';
import { formatDate, formatRating, reviewsLabel } from '../lib/format';
import { validateReason } from '../lib/validation';

type StatusFilter = 'published' | 'hidden' | 'all';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'published', label: 'Опубликованные' },
  { value: 'hidden', label: 'Скрытые' },
  { value: 'all', label: 'Все' },
];

export function ModerationPage() {
  useDocumentTitle('Модерация — NEON VAULT');
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<StatusFilter>('published');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  const [hideTarget, setHideTarget] = useState<ModerationRow | null>(null);
  const [reason, setReason] = useState<string>(MODERATION_REASONS[0]);
  const [comment, setComment] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const listQuery = useQuery({
    queryKey: qk.moderation({ status, q: debouncedSearch, page }),
    queryFn: () => moderationApi.list({ status, q: debouncedSearch.trim() || undefined, page }),
  });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['moderation'] }),
      queryClient.invalidateQueries({ queryKey: ['reviews'] }),
      queryClient.invalidateQueries({ queryKey: qk.home }),
      queryClient.invalidateQueries({ queryKey: ['top'] }),
      queryClient.invalidateQueries({ queryKey: ['game'] }),
    ]);
  };

  const openHide = (row: ModerationRow) => {
    setHideTarget(row);
    setReason(MODERATION_REASONS[0]);
    setComment('');
    setReasonError(null);
  };

  const submitHide = async () => {
    if (!hideTarget) return;
    const finalReason = reason === 'Другое' ? comment.trim() : comment.trim() ? `${reason}. ${comment.trim()}` : reason;
    const error = validateReason(finalReason);
    if (error) {
      setReasonError(error);
      return;
    }

    setBusy(true);
    try {
      await moderationApi.hide(hideTarget.id, finalReason);
      notify('Отзыв скрыт');
      setHideTarget(null);
      await refresh();
    } catch (error) {
      if (error instanceof ApiError) notify(error.message, 'error');
      else notify('Не удалось скрыть отзыв', 'error');
    } finally {
      setBusy(false);
    }
  };

  const restore = async (row: ModerationRow) => {
    try {
      await moderationApi.restore(row.id);
      notify('Отзыв восстановлен');
      await refresh();
    } catch {
      notify('Не удалось восстановить отзыв', 'error');
    }
  };

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;

  return (
    <div className="container page moderation-page">
      <h1 className="page__title">Модерация отзывов</h1>

      <div className="moderation-toolbar">
        <div className="segmented" role="group" aria-label="Статус отзывов">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`segmented__item${status === tab.value ? ' is-active' : ''}`}
              aria-pressed={status === tab.value}
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          className="input moderation-toolbar__search"
          type="search"
          placeholder="Поиск по игре или автору"
          aria-label="Поиск по игре или автору"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />

        {!listQuery.isLoading && <span className="moderation-toolbar__count">{reviewsLabel(total)}</span>}
      </div>

      {listQuery.isLoading && <ReviewsSkeleton count={4} />}
      {listQuery.isError && <ErrorState onRetry={() => void listQuery.refetch()} />}

      {!listQuery.isLoading && !listQuery.isError && items.length === 0 && (
        <EmptyState
          title={status === 'hidden' ? 'Скрытых отзывов нет' : 'Отзывов нет'}
          text={status === 'hidden' ? 'Всё в порядке.' : 'Измените фильтр или поиск.'}
          action={
            status !== 'published' ? (
              <button type="button" className="btn btn--lime" onClick={() => setStatus('published')}>Опубликованные</button>
            ) : undefined
          }
        />
      )}

      <div className="moderation-list">
        {items.map((review) => (
          <article className={`review moderation-card${review.status === 'hidden' ? ' review--hidden' : ''}`} key={review.id}>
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
                <span className="review__value">★ {formatRating(review.rating)}</span>
              </div>
            </header>

            <p className="review__game">
              <Link to={`/game/${review.game.slug}`}>{review.game.title}</Link>
            </p>

            <p className="review__text">{review.text}</p>

            {review.status === 'hidden' && (
              <p className="review__reason">
                Причина: {review.moderationReason}
                {review.moderatedBy ? ` · ${review.moderatedBy.login}` : ''}
              </p>
            )}

            <footer className="review__foot">
              <span className={`status status--${review.status}`}>
                {review.status === 'published' ? 'Опубликован' : 'Скрыт'}
              </span>
              <span className="review__actions">
                {review.status === 'published' ? (
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => openHide(review)}>Скрыть</button>
                ) : (
                  <button type="button" className="btn btn--ghost btn--xs" onClick={() => restore(review)}>Восстановить</button>
                )}
              </span>
            </footer>
          </article>
        ))}
      </div>

      {listQuery.data && listQuery.data.totalPages > 1 && (
        <Pagination page={listQuery.data.page} totalPages={listQuery.data.totalPages} onChange={setPage} />
      )}

      <Modal
        open={Boolean(hideTarget)}
        onClose={() => setHideTarget(null)}
        title="Скрыть отзыв"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setHideTarget(null)} disabled={busy}>Отмена</button>
            <button type="button" className="btn btn--lime" onClick={submitHide} disabled={busy}>
              {busy && <span className="spinner" aria-hidden="true" />}
              Скрыть
            </button>
          </>
        }
      >
        <div className="hide-form">
          <div className="field">
            <label className="field__label" htmlFor="hide-reason">Причина</label>
            <select
              id="hide-reason"
              className="input select"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              {MODERATION_REASONS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="hide-comment">
              Комментарий {reason === 'Другое' ? '(обязателен)' : '(необязателен)'}
            </label>
            <textarea
              id="hide-comment"
              className="input textarea"
              rows={3}
              maxLength={300}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <p className="field__hint">До 300 символов</p>
            {reasonError && <p className="field__error">{reasonError}</p>}
          </div>
        </div>
      </Modal>
    </div>
  );
}
