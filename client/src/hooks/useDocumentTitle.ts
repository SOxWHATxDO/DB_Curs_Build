import { useEffect } from 'react';

/** Ставит document.title по шаблону из ТЗ. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
