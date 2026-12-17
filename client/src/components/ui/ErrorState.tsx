import { RefreshIcon } from './Icons';

type ErrorStateProps = {
  title?: string;
  text?: string;
  onRetry?: () => void;
};

export function ErrorState({ title = 'Не удалось загрузить данные', text, onRetry }: ErrorStateProps) {
  return (
    <div className="empty-state" role="alert">
      <p className="empty-state__title">{title}</p>
      {text && <p className="empty-state__text">{text}</p>}
      {onRetry && (
        <button type="button" className="btn btn--ghost" onClick={onRetry}>
          <RefreshIcon size={16} />
          Повторить
        </button>
      )}
    </div>
  );
}
