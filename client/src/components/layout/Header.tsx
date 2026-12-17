import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useUI } from '../../hooks/useUI';
import { NAV_LINKS } from '../../lib/constants';
import { Logo } from './Logo';
import { SearchBox } from './SearchBox';
import { MobileDrawer } from './MobileDrawer';
import { CloseIcon, LogoutIcon, MenuIcon, SearchIcon, ShieldIcon, UserIcon } from '../ui/Icons';

export function Header() {
  const { user, logout } = useAuth();
  const { openAuth } = useUI();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const onLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className="header">
        <div className="container header__inner">
          <Logo />

          <nav className="header__nav" aria-label="Основная навигация">
            {NAV_LINKS.map((link) => {
              const active = link.match.some((prefix) => location.pathname.startsWith(prefix));
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`header__link${active ? ' is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="header__search">
            <SearchBox />
          </div>

          <div className="header__actions">
            <button
              type="button"
              className="icon-btn header__search-toggle"
              aria-label="Открыть поиск"
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon />
            </button>

            {user ? (
              <div className="user-menu" ref={menuRef}>
                <button
                  type="button"
                  className="user-menu__trigger"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  {user.avatar ? (
                    <img src={user.avatar} alt="" width={36} height={36} />
                  ) : (
                    <span className="avatar-fallback" aria-hidden="true">{user.login.charAt(0)}</span>
                  )}
                  <span className="user-menu__name">{user.login}</span>
                </button>

                {menuOpen && (
                  <div className="user-menu__dropdown" role="menu">
                    <Link to="/profile" role="menuitem" className="user-menu__item" onClick={() => setMenuOpen(false)}>
                      <UserIcon size={16} />
                      Профиль
                    </Link>
                    <Link to="/profile?tab=reviews" role="menuitem" className="user-menu__item" onClick={() => setMenuOpen(false)}>
                      Мои отзывы
                    </Link>
                    {(user.role === 'moderator' || user.role === 'admin') && (
                      <Link to="/moderation" role="menuitem" className="user-menu__item" onClick={() => setMenuOpen(false)}>
                        <ShieldIcon size={16} />
                        Модерация
                      </Link>
                    )}
                    {user.role === 'admin' && (
                      <Link to="/admin" role="menuitem" className="user-menu__item" onClick={() => setMenuOpen(false)}>
                        Админка
                      </Link>
                    )}
                    <button type="button" role="menuitem" className="user-menu__item" onClick={onLogout}>
                      <LogoutIcon size={16} />
                      Выйти
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button type="button" className="btn btn--ghost header__login" onClick={() => openAuth('login')}>
                Войти
              </button>
            )}

            <button
              type="button"
              className="icon-btn header__burger"
              aria-label="Открыть меню"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="mobile-search" role="dialog" aria-modal="true" aria-label="Поиск">
          <div className="mobile-search__head">
            <SearchBox variant="header" autoFocus onDone={() => setSearchOpen(false)} />
            <button type="button" className="icon-btn" aria-label="Закрыть поиск" onClick={() => setSearchOpen(false)}>
              <CloseIcon />
            </button>
          </div>
        </div>
      )}

      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
