import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import { GameGrid } from '../components/game/GameGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { ExternalIcon } from '../components/ui/Icons';
import { GameGridSkeleton, Skeleton } from '../components/ui/Skeleton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatRating, gamesLabel } from '../lib/format';

type CompanyPageProps = {
  kind: 'developers' | 'publishers';
};

export function CompanyPage({ kind }: CompanyPageProps) {
  const { id = '' } = useParams();
  const numericId = Number(id);
  const valid = Number.isInteger(numericId) && numericId > 0;

  const companyQuery = useQuery({
    queryKey: qk.company(kind, numericId),
    queryFn: () => catalogApi.company(kind, numericId),
    enabled: valid,
  });

  const title = companyQuery.data ? `${companyQuery.data.company.name} — NEON VAULT` : 'Компания — NEON VAULT';
  useDocumentTitle(title);

  const notFound = companyQuery.error instanceof ApiError && companyQuery.error.status === 404;

  if (!valid || notFound) {
    return (
      <div className="container page">
        <EmptyState
          title="Компания не найдена"
          text="Проверьте адрес или вернитесь в каталог."
          action={<Link className="btn btn--lime" to="/catalog">В каталог</Link>}
        />
      </div>
    );
  }

  if (companyQuery.isLoading) {
    return (
      <div className="container page" aria-busy="true">
        <Skeleton width={320} height={44} />
        <div style={{ height: 16 }} />
        <Skeleton width={240} height={16} />
        <div style={{ height: 40 }} />
        <GameGridSkeleton count={4} />
      </div>
    );
  }

  if (companyQuery.isError) {
    return (
      <div className="container page">
        <ErrorState onRetry={() => void companyQuery.refetch()} />
      </div>
    );
  }

  const data = companyQuery.data;
  if (!data) return null;

  const { company, games } = data;

  return (
    <div className="container page company-page">
      <h1 className="page__title">{company.name}</h1>

      <p className="company-meta">
        {company.country && <span>{company.country}</span>}
        {company.website && (
          <a href={company.website} target="_blank" rel="noopener noreferrer">
            {company.website.replace(/^https?:\/\//, '')}
            <ExternalIcon size={14} />
          </a>
        )}
      </p>

      <p className="company-facts">
        {gamesLabel(company.gamesCount)}
        {company.avgRating > 0 && <> · средний рейтинг {formatRating(company.avgRating)}</>}
      </p>

      {games.length === 0 ? (
        <EmptyState
          title={kind === 'developers' ? 'У этой студии пока нет игр в каталоге' : 'У этого издателя пока нет игр в каталоге'}
          action={<Link className="btn btn--lime" to="/catalog">Открыть каталог</Link>}
        />
      ) : (
        <GameGrid games={games} />
      )}
    </div>
  );
}
