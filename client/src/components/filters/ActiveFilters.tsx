import type { CatalogQuery, FiltersMeta } from '../../api/types';
import { formatRating } from '../../lib/format';
import { CloseIcon } from '../ui/Icons';

type ActiveFiltersProps = {
  meta: FiltersMeta | undefined;
  value: CatalogQuery;
  onChange: (patch: Partial<CatalogQuery>) => void;
  onReset: () => void;
};

export function ActiveFilters({ meta, value, onChange, onReset }: ActiveFiltersProps) {
  const chips: { key: string; label: string; clear: () => void }[] = [];

  if (value.q) {
    chips.push({ key: 'q', label: `Поиск: «${value.q}»`, clear: () => onChange({ q: undefined }) });
  }

  const genre = meta?.genres.find((item) => item.id === value.genre);
  if (genre) chips.push({ key: 'genre', label: genre.name, clear: () => onChange({ genre: undefined }) });

  const platform = meta?.platforms.find((item) => item.id === value.platform);
  if (platform) chips.push({ key: 'platform', label: platform.name, clear: () => onChange({ platform: undefined }) });

  if (value.yearFrom || value.yearTo) {
    const label = value.yearFrom && value.yearTo
      ? `${value.yearFrom}–${value.yearTo}`
      : value.yearFrom
        ? `с ${value.yearFrom}`
        : `до ${value.yearTo}`;
    chips.push({ key: 'years', label, clear: () => onChange({ yearFrom: undefined, yearTo: undefined }) });
  }

  if (value.ratingMin) {
    chips.push({
      key: 'ratingMin',
      label: `★ ${formatRating(value.ratingMin)} и выше`,
      clear: () => onChange({ ratingMin: undefined }),
    });
  }

  const developer = meta?.developers.find((item) => item.id === value.developer);
  if (developer) chips.push({ key: 'developer', label: developer.name, clear: () => onChange({ developer: undefined }) });

  const publisher = meta?.publishers.find((item) => item.id === value.publisher);
  if (publisher) chips.push({ key: 'publisher', label: publisher.name, clear: () => onChange({ publisher: undefined }) });

  if (chips.length === 0) return null;

  return (
    <div className="active-filters">
      {chips.map((chip) => (
        <button key={chip.key} type="button" className="chip" onClick={chip.clear}>
          {chip.label}
          <CloseIcon size={14} />
          <span className="sr-only">Снять фильтр</span>
        </button>
      ))}
      <button type="button" className="active-filters__reset" onClick={onReset}>
        Сбросить всё
      </button>
    </div>
  );
}
