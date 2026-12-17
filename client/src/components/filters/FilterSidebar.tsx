import type { CatalogQuery, FiltersMeta } from '../../api/types';
import { RATING_FILTERS } from '../../lib/constants';
import { formatNumber } from '../../lib/format';
import { CompanySelect } from './CompanySelect';

type FilterSidebarProps = {
  meta: FiltersMeta;
  value: CatalogQuery;
  onChange: (patch: Partial<CatalogQuery>) => void;
  onReset: () => void;
};

export function FilterSidebar({ meta, value, onChange, onReset }: FilterSidebarProps) {
  const years: number[] = [];
  if (meta.years.min && meta.years.max) {
    for (let year = meta.years.max; year >= meta.years.min; year -= 1) years.push(year);
  }

  return (
    <div className="filters">
      <fieldset className="filters__group">
        <legend className="filters__legend">Жанр</legend>
        <label className="radio">
          <input
            type="radio"
            name="genre"
            checked={!value.genre}
            onChange={() => onChange({ genre: undefined })}
          />
          <span>Все жанры</span>
        </label>
        {meta.genres.map((genre) => (
          <label className="radio" key={genre.id}>
            <input
              type="radio"
              name="genre"
              checked={value.genre === genre.id}
              onChange={() => onChange({ genre: genre.id })}
            />
            <span>{genre.name}</span>
            <span className="radio__count">{formatNumber(genre.gamesCount)}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filters__group">
        <legend className="filters__legend">Платформа</legend>
        <label className="radio">
          <input
            type="radio"
            name="platform"
            checked={!value.platform}
            onChange={() => onChange({ platform: undefined })}
          />
          <span>Все платформы</span>
        </label>
        {meta.platforms.map((platform) => (
          <label className="radio" key={platform.id}>
            <input
              type="radio"
              name="platform"
              checked={value.platform === platform.id}
              onChange={() => onChange({ platform: platform.id })}
            />
            <span>{platform.name}</span>
            <span className="radio__count">{formatNumber(platform.gamesCount)}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filters__group">
        <legend className="filters__legend">Годы</legend>
        <div className="filters__years">
          <label className="filters__year">
            <span>от</span>
            <select
              className="input select"
              value={value.yearFrom ?? ''}
              onChange={(event) => onChange({ yearFrom: event.target.value ? Number(event.target.value) : undefined })}
            >
              <option value="">—</option>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
          <label className="filters__year">
            <span>до</span>
            <select
              className="input select"
              value={value.yearTo ?? ''}
              onChange={(event) => onChange({ yearTo: event.target.value ? Number(event.target.value) : undefined })}
            >
              <option value="">—</option>
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="filters__group">
        <legend className="filters__legend">Рейтинг</legend>
        {RATING_FILTERS.map((option) => (
          <label className="radio" key={option.value || 'any'}>
            <input
              type="radio"
              name="ratingMin"
              checked={String(value.ratingMin ?? '') === option.value}
              onChange={() => onChange({ ratingMin: option.value ? Number(option.value) : undefined })}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>

      <div className="filters__group">
        <CompanySelect
          label="Разработчик"
          value={value.developer}
          options={meta.developers}
          placeholder="Любой"
          onChange={(id) => onChange({ developer: id })}
        />
        <CompanySelect
          label="Издатель"
          value={value.publisher}
          options={meta.publishers}
          placeholder="Любой"
          onChange={(id) => onChange({ publisher: id })}
        />
      </div>

      <button type="button" className="btn btn--ghost btn--block" onClick={onReset}>
        Сбросить фильтры
      </button>
    </div>
  );
}
