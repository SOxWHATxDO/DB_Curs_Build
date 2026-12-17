import type { Requirements } from '../../api/types';
import { EmptyState } from '../ui/EmptyState';

type RequirementsTableProps = {
  requirements: { minimum: Requirements | null; recommended: Requirements | null } | null;
};

const ROWS: { key: keyof Requirements; label: string }[] = [
  { key: 'os', label: 'ОС' },
  { key: 'cpu', label: 'Процессор' },
  { key: 'ram', label: 'ОЗУ' },
  { key: 'gpu', label: 'Видеокарта' },
  { key: 'disk', label: 'Место на диске' },
];

function RequirementCard({ title, data }: { title: string; data: Requirements | null }) {
  return (
    <div className="requirements">
      <h3 className="requirements__title">{title}</h3>
      {data ? (
        <dl className="requirements__list">
          {ROWS.map((row) => (
            <div className="requirements__row" key={row.key}>
              <dt>{row.label}</dt>
              <dd>{data[row.key] || '—'}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="requirements__empty">Не указаны</p>
      )}
    </div>
  );
}

export function RequirementsTable({ requirements }: RequirementsTableProps) {
  if (!requirements) {
    return (
      <EmptyState
        title="Требования не указаны"
        text="Автор карточки не добавил системные требования."
        compact
      />
    );
  }

  return (
    <div className="requirements-grid">
      <RequirementCard title="Минимальные" data={requirements.minimum} />
      <RequirementCard title="Рекомендуемые" data={requirements.recommended} />
    </div>
  );
}
