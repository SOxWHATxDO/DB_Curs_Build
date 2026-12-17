import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useUI } from '../../hooks/useUI';
import { NAV_LINKS } from '../../lib/constants';
import { CloseIcon } from '../ui/Icons';

type MobileDrawerProps = {
  open: boolean;
  onClose: () => void;
};

export function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  const { user, logout } = useAuth();
  const { openAuth } = useUI();

  // onClose приходит новой стрелкой на каждый рендер Header: держим ссылку,
  // чтобы эффект не снимал и не ставил блокировку прокрутки постоянно.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="drawer-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="drawer" aria-label="Меню">
        <div className="drawer__head">
          <span className="drawer__title">Меню</span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть меню">
            <CloseIcon />
          </button>
        </div>

        <nav className="drawer__nav">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} onClick={onClose} className="drawer__link">
              {link.label}
            </NavLink>
          ))}
          {user && (
            <NavLink to="/profile" onClick={onClose} className="drawer__link">
              Профиль
            </NavLink>
          )}
          {user && (user.role === 'moderator' || user.role === 'admin') && (
            <NavLink to="/moderation" onClick={onClose} className="drawer__link">
              Модерация
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" onClick={onClose} className="drawer__link">
              Админка
            </NavLink>
          )}
        </nav>

        <div className="drawer__foot">
          {user ? (
            <>
              <Link to="/profile" className="drawer__user" onClick={onClose}>
                {user.avatar ? <img src={user.avatar} alt="" width={40} height={40} /> : <span className="avatar-fallback">{user.login.charAt(0)}</span>}
                <span>{user.login}</span>
              </Link>
              <button
                type="button"
                className="btn btn--ghost btn--block"
                onClick={async () => {
                  await logout();
                  onClose();
                }}
              >
                Выйти
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn--lime btn--block"
              onClick={() => {
                onClose();
                openAuth('login');
              }}
            >
              Войти
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
