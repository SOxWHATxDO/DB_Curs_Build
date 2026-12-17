import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { CatalogQuery } from '../api/types';
import { ActiveFilters } from '../components/filters/ActiveFilters';
import { FilterSidebar } from '../components/filters/FilterSidebar';
import { GameGrid } from '../components/game/GameGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { FilterIcon, SearchIcon } from '../components/ui/Icons';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { GameGridSkeleton } from '../components/ui/Skeleton';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { SORT_OPTIONS } from '../lib/constants';
import { gamesLabel } from '../lib/format';
import { catalogParamsFromQuery, catalogQueryFromParams } from '../lib/query';

export function CatalogPage() {
  useDocumentTitle('Каталог игр — NEON VAULT');
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useMemo(() => catalogQueryFromParams(searchParams), [searchParams]);
  const [searchText, setSearchText] = useState(query.q ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debouncedSearch = useDebounce(searchText, 300);

  const metaQuery = useQuery({ queryKey: qk.filters, queryFn: catalogApi.filters, staleTime: 5 * 60_000 });
  const gamesQuery = useQuery({
    queryKey: qk.games(query),
    queryFn: ({ signal }) => catalogApi.games(query, signal),
    placeholderData: keepPreviousData,
  });

  // Ввод в поиске обновляет URL через replaceState, чтобы не засорять историю.
  useEffect(() => {
    const next = debouncedSearch.trim();
    const current = query.q ?? '';
    if (next === current) return;
    if (next.length === 1) return;
    const params = catalogParamsFromQuery({ ...query, q: next || undefined, page: 1 });
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, query, setSearchParams]);

  useEffect(() => {
    setSearchText(query.q ?? '');
    // Синхронизация только при внешнем изменении URL (назад/вперёд, чип).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.q]);

  const update = (patch: Partial<CatalogQuery>, options: { replace?: boolean } = {}) => {
    const next: CatalogQuery = { ...query, ...patch };
    if (!('page' in patch)) next.page = 1;
    setSearchParams(catalogParamsFromQuery(next), { replace: options.replace ?? false });
  };

  const reset = () => {
    setSearchText('');
    setSearchParams(new URLSearchParams());
  };

  const total = gamesQuery.data?.total ?? 0;
  const items = gamesQuery.data?.items ?? [];
  const isInitialLoading = gamesQuery.isLoading;
  const isRefreshing = gamesQuery.isFetching && !gamesQuery.isLoading;

  return (
    <div className="container page catalog-page">
      <header className="page-head">
        <h1 className="page__title">Каталог игр</h1>
        {!isInitialLoading && <span className="page-head__count">{gamesLabel(total)}</span>}
      </header>

      <div className="catalog-toolbar">
        <div className="catalog-toolbar__search">
          <SearchIcon size={18} className="catalog-toolbar__icon" />
          <input
            className="input"
            type="search"
            value={searchText}
            placeholder="Поиск по названию, студии, жанру"
            aria-label="Поиск в каталоге"
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>

        <label className="catalog-toolbar__sort">
          <span className="sr-only">Сортировка</span>
          <select
            className="input select"
            value={query.sort ?? 'rating'}
            onChange={(event) => update({ sort: event.target.value as CatalogQuery['sort'] })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <button type="button" className="btn btn--ghost catalog-toolbar__filters" onClick={() => setFiltersOpen(true)}>
          <FilterIcon size={18} />
          Фильтры
        </button>
      </div>

      <ActiveFilters meta={metaQuery.data} value={query} onChange={update} onReset={reset} />

      <div className="catalog-layout">
        <aside className="catalog-sidebar" aria-label="Фильтры каталога">
          {metaQuery.data ? (
            <FilterSidebar meta={metaQuery.data} value={query} onChange={update} onReset={reset} />
          ) : (
            <div className="filters" aria-hidden="true">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="filters__placeholder" key={index} />
              ))}
            </div>
          )}
        </aside>

        <section className="catalog-results" aria-busy={isRefreshing}>
          {isInitialLoading && <GameGridSkeleton count={8} />}

          {!isInitialLoading && gamesQuery.isError && (
            <ErrorState onRetry={() => void gamesQuery.refetch()} />
          )}

          {!isInitialLoading && !gamesQuery.isError && items.length === 0 && (
            <EmptyState
              title="Ничего не найдено"
              text="Измените фильтры или попробуйте другой запрос."
              action={<button type="button" className="btn btn--lime" onClick={reset}>Сбросить фильтры</button>}
            />
          )}

          {!isInitialLoading && !gamesQuery.isError && items.length > 0 && (
            <>
              <GameGrid games={items} />
              <Pagination
                page={gamesQuery.data?.page ?? 1}
                totalPages={gamesQuery.data?.totalPages ?? 1}
                onChange={(page) => update({ page })}
              />
            </>
          )}
        </section>
      </div>

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Фильтры"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={reset}>Сбросить</button>
            <button type="button" className="btn btn--lime" onClick={() => setFiltersOpen(false)}>Применить</button>
          </>
        }
      >
        {metaQuery.data && (
          <FilterSidebar
            meta={metaQuery.data}
            value={query}
            onChange={update}
            onReset={reset}
          />
        )}
      </Modal>
    </div>
  );
}
