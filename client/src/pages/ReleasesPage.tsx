import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ChevronDownIcon, DownloadIcon } from '../components/ui/Icons';
import { RowsSkeleton } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate, formatRating, formatYearRange, gamesLabel } from '../lib/format';
import { parsePositiveInt, parseYear } from '../lib/query';

export function ReleasesPage() {
  useDocumentTitle('Хронология релизов — NEON VAULT');
  const [searchParams, setSearchParams] = useSearchParams();

  const yearFrom = parseYear(searchParams.get('yearFrom'));
  const yearTo = parseYear(searchParams.get('yearTo'));
  const genre = parsePositiveInt(searchParams.get('genre'));

  const releasesQuery = useQuery({
    queryKey: qk.releases({ yearFrom, yearTo, genre }),
    queryFn: () => catalogApi.releases({ yearFrom, yearTo, genre }),
  });
  const metaQuery = useQuery({ queryKey: qk.filters, queryFn: catalogApi.filters, staleTime: 5 * 60_000 });

  const update = (patch: { yearFrom?: number; yearTo?: number; genre?: number }) => {
    const params = new URLSearchParams();
    const next = { yearFrom, yearTo, genre, ...patch };
    if (next.yearFrom) params.set('yearFrom', String(next.yearFrom));
    if (next.yearTo) params.set('yearTo', String(next.yearTo));
    if (next.genre) params.set('genre', String(next.genre));
    setSearchParams(params);
  };

  const reset = () => setSearchParams(new URLSearchParams());
  const summary = releasesQuery.data?.summary;
  const groups = releasesQuery.data?.groups ?? [];
  const total = releasesQuery.data?.total ?? 0;

  const years: number[] = [];
  if (metaQuery.data?.years.min && metaQuery.data.years.max) {
    for (let year = metaQuery.data.years.max; year >= metaQuery.data.years.min; year -= 1) years.push(year);
  }

  return (
    <div className="container page releases-page">
      <h1 className="page__title">Хронология релизов</h1>
      {summary && summary.games > 0 && (
        <p className="page__lead">
          {gamesLabel(summary.games)} · {formatYearRange(summary.yearFrom, summary.yearTo)}
        </p>
      )}

      <div className="releases-toolbar">
        <label className="releases-toolbar__field">
          <span>Год от</span>
          <select
            className="input select"
            value={yearFrom ?? ''}
            onChange={(event) => update({ yearFrom: event.target.value ? Number(event.target.value) : undefined })}
          >
            <option value="">—</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>

        <label className="releases-toolbar__field">
          <span>Год до</span>
          <select
            className="input select"
            value={yearTo ?? ''}
            onChange={(event) => update({ yearTo: event.target.value ? Number(event.target.value) : undefined })}
          >
            <option value="">—</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>

        <label className="releases-toolbar__field releases-toolbar__field--wide">
          <span>Жанр</span>
          <select
            className="input select"
            value={genre ?? ''}
            onChange={(event) => update({ genre: event.target.value ? Number(event.target.value) : undefined })}
          >
            <option value="">Все жанры</option>
            {(metaQuery.data?.genres ?? []).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>

        <a
          className="btn btn--ghost releases-toolbar__csv"
          href={catalogApi.releasesCsvUrl({ yearFrom, yearTo, genre })}
          download
        >
          <DownloadIcon size={16} />
          Скачать CSV
        </a>
      </div>

      {releasesQuery.isLoading && <RowsSkeleton count={8} />}

      {releasesQuery.isError && <ErrorState onRetry={() => void releasesQuery.refetch()} />}

      {!releasesQuery.isLoading && !releasesQuery.isError && total === 0 && (
        <EmptyState
          title="За выбранные годы релизов нет"
          text="Измените диапазон или жанр."
          action={<button type="button" className="btn btn--lime" onClick={reset}>Сбросить</button>}
        />
      )}

      {groups.map((group, index) => (
        <details className="release-group" key={group.year} open={index === 0}>
          <summary className="release-group__head">
            <span className="release-group__year">{group.year}</span>
            <span className="release-group__count">{gamesLabel(group.items.length)}</span>
            <ChevronDownIcon size={18} className="release-group__chevron" />
          </summary>

          <table className="release-table">
            <thead>
              <tr>
                <th scope="col">Дата</th>
                <th scope="col">Игра</th>
                <th scope="col">Разработчик</th>
                <th scope="col">Издатель</th>
                <th scope="col">Рейтинг</th>
              </tr>
            </thead>
            <tbody>
              {group.items.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.releaseDate)}</td>
                  <td><Link to={`/game/${item.slug}`}>{item.title}</Link></td>
                  <td>{item.developer}</td>
                  <td>{item.publisher}</td>
                  <td className="release-table__rating">★ {formatRating(item.rating)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="release-cards">
            {group.items.map((item) => (
              <Link className="release-card" key={item.id} to={`/game/${item.slug}`}>
                <span className="release-card__date">{formatDate(item.releaseDate)}</span>
                <span className="release-card__title">{item.title}</span>
                <span className="release-card__meta">{item.developer} · {item.publisher}</span>
                <span className="release-card__rating">★ {formatRating(item.rating)}</span>
              </Link>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
