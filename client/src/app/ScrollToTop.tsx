import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** При переходе между страницами прокрутка возвращается вверх (вкладки игры не считаются). */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return null;
}
