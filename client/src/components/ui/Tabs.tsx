import { useId, type KeyboardEvent } from 'react';

type TabsProps = {
  items: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
};

export function Tabs({ items, value, onChange, ariaLabel }: TabsProps) {
  const baseId = useId();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const index = items.findIndex((item) => item.id === value);
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const next = items[(index + delta + items.length) % items.length];
    onChange(next.id);
    document.getElementById(`${baseId}-${next.id}`)?.focus();
  };

  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            id={`${baseId}-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${baseId}-panel`}
            tabIndex={active ? 0 : -1}
            className={`tab${active ? ' is-active' : ''}`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {typeof item.count === 'number' && <span className="tab__count">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
