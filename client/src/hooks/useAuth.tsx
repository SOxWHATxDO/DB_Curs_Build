import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { authApi, usersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { Role, User } from '../api/types';

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  login: (login: string, password: string) => Promise<User>;
  register: (payload: { login: string; email: string; password: string; passwordConfirm: string }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { email?: string; avatar?: string | null }) => Promise<User>;
  hasRole: (role: Role) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const ROLE_WEIGHT: Record<Role, number> = { user: 1, moderator: 2, admin: 3 };

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: qk.me,
    queryFn: authApi.me,
    retry: false,
    staleTime: 60_000,
  });

  const login = useCallback(
    async (loginValue: string, password: string) => {
      const user = await authApi.login(loginValue, password);
      queryClient.setQueryData(qk.me, user);
      return user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: { login: string; email: string; password: string; passwordConfirm: string }) => {
      const user = await authApi.register(payload);
      queryClient.setQueryData(qk.me, user);
      return user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    queryClient.setQueryData(qk.me, null);
    // Персональные данные не должны оставаться в кэше после выхода.
    queryClient.removeQueries({ queryKey: qk.myReviews });
    queryClient.removeQueries({ queryKey: ['moderation'] });
    queryClient.removeQueries({ queryKey: ['admin'] });
  }, [queryClient]);

  const updateProfile = useCallback(
    async (payload: { email?: string; avatar?: string | null }) => {
      const user = await usersApi.updateMe(payload);
      queryClient.setQueryData(qk.me, user);
      return user;
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      isLoading: meQuery.isLoading,
      isError: meQuery.isError,
      refetch: () => void meQuery.refetch(),
      login,
      register,
      logout,
      updateProfile,
      hasRole: (role: Role) => {
        const current = meQuery.data?.role;
        return current ? ROLE_WEIGHT[current] >= ROLE_WEIGHT[role] : false;
      },
    }),
    [meQuery.data, meQuery.isLoading, meQuery.isError, meQuery.refetch, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth используется вне AuthProvider');
  return context;
}
