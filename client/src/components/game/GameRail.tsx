import { useRef, type ReactNode } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../ui/Icons';

/** Горизонтальная лента: стрелки на десктопе, свайп на мобильном. */
export function GameRail({ children, label }: { children: ReactNode; label: string }) {
  const railRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: -1 | 1) => {
    railRef.current?.scrollBy({ left: direction * Math.min((railRef.current?.clientWidth ?? 600) * 0.85, 900), behavior: 'smooth' });
  };

  return (
    <div className="rail">
      <div className="rail__viewport" ref={railRef} role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      <button type="button" className="rail__arrow rail__arrow--prev" onClick={() => scroll(-1)} aria-label="Прокрутить влево">
        <ChevronLeftIcon />
      </button>
      <button type="button" className="rail__arrow rail__arrow--next" onClick={() => scroll(1)} aria-label="Прокрутить вправо">
        <ChevronRightIcon />
      </button>
    </div>
  );
}
