import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Страница не найдена — NEON VAULT');

  return (
    <div className="container page">
      <div className="notfound">
        <h1 className="page__title">Страница не найдена</h1>
        <p className="page__lead">Проверьте адрес или вернитесь в каталог.</p>
        <div className="notfound__actions">
          <Link className="btn btn--lime" to="/">На главную</Link>
          <Link className="btn btn--ghost" to="/catalog">В каталог</Link>
        </div>
      </div>
    </div>
  );
}
