import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type AuthMode = 'login' | 'register';

type AuthModalState = {
  open: boolean;
  mode: AuthMode;
  onSuccess?: () => void;
};

type UIContextValue = {
  authModal: AuthModalState;
  openAuth: (mode?: AuthMode, onSuccess?: () => void) => void;
  closeAuth: () => void;
  trailerUrl: string | null;
  openTrailer: (url: string) => void;
  closeTrailer: () => void;
};

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [authModal, setAuthModal] = useState<AuthModalState>({ open: false, mode: 'login' });
  const [trailerUrl, setTrailerUrl] = useState<string | null>(null);

  const openAuth = useCallback((mode: AuthMode = 'login', onSuccess?: () => void) => {
    setAuthModal({ open: true, mode, onSuccess });
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModal((current) => ({ ...current, open: false, onSuccess: undefined }));
  }, []);

  const value = useMemo<UIContextValue>(
    () => ({
      authModal,
      openAuth,
      closeAuth,
      trailerUrl,
      openTrailer: setTrailerUrl,
      closeTrailer: () => setTrailerUrl(null),
    }),
    [authModal, openAuth, closeAuth, trailerUrl],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI(): UIContextValue {
  const context = useContext(UIContext);
  if (!context) throw new Error('useUI используется вне UIProvider');
  return context;
}
