import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Logo />
          <p className="footer__desc">Каталог видеоигр с оценками игроков и отзывами.</p>
        </div>

        <nav className="footer__nav" aria-label="Навигация в подвале">
          <Link to="/catalog">Каталог</Link>
          <Link to="/top">Топ-10</Link>
          <Link to="/releases">Хронология</Link>
          <Link to="/about">О проекте</Link>
        </nav>

        <p className="footer__copy">© {year} NEON VAULT</p>
      </div>
    </footer>
  );
}
