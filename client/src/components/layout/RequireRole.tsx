import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useUI } from '../../hooks/useUI';
import type { Role } from '../../api/types';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const ROLE_WEIGHT: Record<Role, number> = { user: 1, moderator: 2, admin: 3 };

type RequireRoleProps = {
  role: Role;
  title: string;
  children: ReactNode;
};

/**
 * Защита маршрута на клиенте — только удобство.
 * Настоящая проверка роли выполняется сервером для каждого запроса.
 */
export function RequireRole({ role, title, children }: RequireRoleProps) {
  useDocumentTitle(`${title} — NEON VAULT`);
  const { user, isLoading } = useAuth();
  const { openAuth } = useUI();
  const location = useLocation();

  useEffect(() => {
    if (!isLoading && !user) openAuth('login');
  }, [isLoading, user, openAuth, location.pathname]);

  if (isLoading) {
    return (
      <div className="container page">
        <h1 className="page__title">{title}</h1>
        <Skeleton width={280} height={36} />
        <div style={{ height: 24 }} />
        <Skeleton width="100%" height={220} radius={20} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container page">
        <h1 className="page__title">{title}</h1>
        <EmptyState
          title="Войдите, чтобы продолжить"
          text="Эта страница доступна после входа в аккаунт."
          action={
            <button type="button" className="btn btn--lime" onClick={() => openAuth('login')}>
              Войти
            </button>
          }
        />
      </div>
    );
  }

  if (ROLE_WEIGHT[user.role] < ROLE_WEIGHT[role]) {
    return (
      <div className="container page">
        <h1 className="page__title">Недостаточно прав</h1>
        <p className="page__lead">Эта страница доступна только пользователям с другой ролью.</p>
        <Link className="btn btn--lime" to="/">На главную</Link>
      </div>
    );
  }

  return <>{children}</>;
}
