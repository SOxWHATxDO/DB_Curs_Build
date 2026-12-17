type SkeletonProps = {
  width?: string | number;
  height?: string | number;
  radius?: number;
  className?: string;
};

export function Skeleton({ width = '100%', height = 16, radius = 8, className = '' }: SkeletonProps) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function GameGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="game-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="game-card game-card--skeleton" key={index}>
          <Skeleton height="auto" className="skeleton--cover" radius={16} />
          <Skeleton width="80%" height={18} />
          <Skeleton width="55%" height={13} />
        </div>
      ))}
    </div>
  );
}

export function ReviewsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="review-list" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="review review--skeleton" key={index}>
          <div className="review__head">
            <Skeleton width={40} height={40} radius={999} />
            <div className="review__meta">
              <Skeleton width={140} height={15} />
              <Skeleton width={90} height={13} />
            </div>
          </div>
          <Skeleton width="100%" height={14} />
          <Skeleton width="92%" height={14} />
          <Skeleton width="60%" height={14} />
        </div>
      ))}
    </div>
  );
}

export function RowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="rows-skeleton" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="rows-skeleton__row" key={index}>
          <Skeleton width={44} height={44} radius={10} />
          <Skeleton width="38%" height={15} />
          <Skeleton width="18%" height={13} />
          <Skeleton width="10%" height={13} />
        </div>
      ))}
    </div>
  );
}
