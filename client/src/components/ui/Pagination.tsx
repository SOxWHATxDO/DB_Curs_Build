import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
};

function pageWindow(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const pages = new Set<number>([1, totalPages, page, page - 1, page + 1]);
  const sorted = [...pages].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];

  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) result.push('gap');
    result.push(value);
  });

  return result;
}

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className="pagination" aria-label="Пагинация">
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeftIcon size={16} />
        Назад
      </button>

      <div className="pagination__pages">
        {pageWindow(page, totalPages).map((value, index) =>
          value === 'gap' ? (
            <span key={`gap-${index}`} className="pagination__gap" aria-hidden="true">…</span>
          ) : (
            <button
              key={value}
              type="button"
              className={`pagination__page${value === page ? ' is-active' : ''}`}
              aria-current={value === page ? 'page' : undefined}
              aria-label={`Страница ${value}`}
              onClick={() => onChange(value)}
            >
              {value}
            </button>
          ),
        )}
      </div>

      <button
        type="button"
        className="btn btn--ghost btn--sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Вперёд
        <ChevronRightIcon size={16} />
      </button>
    </nav>
  );
}
