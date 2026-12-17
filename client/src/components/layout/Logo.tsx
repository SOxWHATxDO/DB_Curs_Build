import { Link } from 'react-router-dom';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="logo" aria-label="NEON VAULT — на главную">
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32" fill="none">
          <rect x="1.5" y="1.5" width="29" height="29" rx="9" stroke="currentColor" strokeWidth="2.4" />
          <path d="M10 22V10l12 12V10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="logo__text">
          NEON<span className="logo__accent">VAULT</span>
        </span>
      )}
    </Link>
  );
}
