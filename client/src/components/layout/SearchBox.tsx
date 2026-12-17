import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { useDebounce } from '../../hooks/useDebounce';
import { formatRating } from '../../lib/format';
import { SearchIcon } from '../ui/Icons';

type SearchBoxProps = {
  variant?: 'header' | 'hero';
  autoFocus?: boolean;
  onDone?: () => void;
  placeholder?: string;
};

export function SearchBox({
  variant = 'header',
  autoFocus = false,
  onDone,
  placeholder = 'Найти игру, студию или жанр',
}: SearchBoxProps) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounced = useDebounce(value.trim(), 200);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const enabled = debounced.length >= 2;
  const suggestQuery = useQuery({
    queryKey: ['suggest', debounced],
    queryFn: ({ signal }) => catalogApi.suggest(debounced, signal),
    enabled,
    staleTime: 30_000,
    retry: false,
  });

  const items = suggestQuery.data?.items ?? [];
  const total = suggestQuery.data?.total ?? 0;
  const optionCount = items.length + (total > 0 ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [debounced]);

  const close = () => {
    setOpen(false);
    onDone?.();
  };

  const goToCatalog = (query: string) => {
    const trimmed = query.trim();
    close();
    inputRef.current?.blur();
    navigate(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (activeIndex >= 0 && activeIndex < items.length) {
      const item = items[activeIndex];
      close();
      navigate(`/game/${item.slug}`);
      return;
    }
    if (activeIndex === items.length && total > 0) {
      goToCatalog(value);
      return;
    }
    goToCatalog(value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (optionCount === 0) return;
      setActiveIndex((current) => {
        const next = event.key === 'ArrowDown' ? current + 1 : current - 1;
        if (next < -1) return optionCount - 1;
        if (next >= optionCount) return -1;
        return next;
      });
    }
  };

  const showDropdown = open && enabled;

  return (
    <div className={`search-box search-box--${variant}`} ref={containerRef}>
      <form className="search-box__form" role="search" onSubmit={submit}>
        <SearchIcon className="search-box__icon" size={variant === 'hero' ? 22 : 18} />
        <input
          ref={inputRef}
          className="search-box__input"
          type="search"
          value={value}
          placeholder={placeholder}
          aria-label="Поиск игр"
          autoComplete="off"
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {variant === 'hero' && (
          <button type="submit" className="btn btn--lime search-box__submit">
            Найти
          </button>
        )}
      </form>

      {showDropdown && (
        <div className="search-suggest">
          {suggestQuery.isLoading && (
            <div className="search-suggest__state">Ищем…</div>
          )}

          {!suggestQuery.isLoading && items.length === 0 && (
            <div className="search-suggest__state">Ничего не найдено</div>
          )}

          {items.length > 0 && (
            <ul className="search-suggest__list" role="listbox" id={listId} aria-label="Подсказки поиска">
              {items.map((item, index) => (
                <li
                  key={item.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  className={`search-suggest__item${activeIndex === index ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    close();
                    navigate(`/game/${item.slug}`);
                  }}
                >
                  <span className="search-suggest__thumb">
                    {item.coverUrl ? <img src={item.coverUrl} alt="" loading="lazy" width={40} height={54} /> : <span aria-hidden="true">{item.title.charAt(0)}</span>}
                  </span>
                  <span className="search-suggest__text">
                    <span className="search-suggest__title">{item.title}</span>
                    <span className="search-suggest__meta">{item.year} · ★ {formatRating(item.rating)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {total > 0 && (
            <button
              type="button"
              id={`${listId}-${items.length}`}
              role="option"
              aria-selected={activeIndex === items.length}
              className={`search-suggest__all${activeIndex === items.length ? ' is-active' : ''}`}
              onMouseEnter={() => setActiveIndex(items.length)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => goToCatalog(value)}
            >
              Все результаты
            </button>
          )}
        </div>
      )}
    </div>
  );
}
