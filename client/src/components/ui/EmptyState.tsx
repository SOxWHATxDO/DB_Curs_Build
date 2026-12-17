import type { ReactNode } from 'react';

type EmptyStateProps = {
  title: string;
  text?: string;
  action?: ReactNode;
  compact?: boolean;
};

export function EmptyState({ title, text, action, compact }: EmptyStateProps) {
  return (
    <div className={`empty-state${compact ? ' empty-state--compact' : ''}`}>
      <p className="empty-state__title">{title}</p>
      {text && <p className="empty-state__text">{text}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
