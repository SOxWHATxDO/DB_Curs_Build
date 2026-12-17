import { ApiError, http } from './client';
import type {
  AdminCompanyRow,
  AdminGameForm,
  AdminGameRow,
  AdminGenreRow,
  AdminPlatformRow,
  AdminSummary,
  AdminUserRow,
  CatalogQuery,
  CompanyData,
  FiltersMeta,
  GameCard,
  GameDetail,
  HomeData,
  ModerationRow,
  MyReview,
  Paged,
  ReleasesData,
  Review,
  ReviewSort,
  Role,
  SuggestItem,
  TopData,
  User,
} from './types';

// ---------------------------------------------------------------------------
// Аккаунт
// ---------------------------------------------------------------------------
export const authApi = {
  me: async (): Promise<User | null> => {
    try {
      const data = await http.get<{ user: User }>('/auth/me');
      return data.user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  login: (login: string, password: string) =>
    http.post<{ user: User }>('/auth/login', { login, password }).then((data) => data.user),
  register: (payload: { login: string; email: string; password: string; passwordConfirm: string }) =>
    http.post<{ user: User }>('/auth/register', payload).then((data) => data.user),
  logout: () => http.post<void>('/auth/logout'),
};

export const usersApi = {
  updateMe: (payload: { email?: string; avatar?: string | null }) =>
    http.patch<{ user: User }>('/users/me', payload).then((data) => data.user),
  changePassword: (payload: { currentPassword: string; newPassword: string; newPasswordConfirm: string }) =>
    http.patch<void>('/users/me/password', payload),
  myReviews: () => http.get<{ items: MyReview[] }>('/users/me/reviews'),
};

// ---------------------------------------------------------------------------
// Каталог и страницы
// ---------------------------------------------------------------------------
export const catalogApi = {
  home: () => http.get<HomeData>('/home'),
  games: (query: CatalogQuery, signal?: AbortSignal) =>
    http.get<Paged<GameCard>>('/games', query as Record<string, string | number | undefined>, signal),
  game: (key: string) => http.get<GameDetail>(`/games/${encodeURIComponent(key)}`),
  reviews: (key: string, query: { sort?: ReviewSort; page?: number; perPage?: number }) =>
    http.get<Paged<Review> & { myReview: Review | null }>(`/games/${encodeURIComponent(key)}/reviews`, query),
  similar: (key: string) => http.get<{ items: GameCard[] }>(`/games/${encodeURIComponent(key)}/similar`),
  top: (genre?: number) => http.get<TopData>('/top', { genre }),
  releases: (query: { yearFrom?: number; yearTo?: number; genre?: number }) =>
    http.get<ReleasesData>('/releases', query),
  releasesCsvUrl: (query: { yearFrom?: number; yearTo?: number; genre?: number }) => {
    const params = new URLSearchParams({ format: 'csv' });
    if (query.yearFrom) params.set('yearFrom', String(query.yearFrom));
    if (query.yearTo) params.set('yearTo', String(query.yearTo));
    if (query.genre) params.set('genre', String(query.genre));
    return `${import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? '/api'}/releases?${params.toString()}`;
  },
  company: (kind: 'developers' | 'publishers', id: number) => http.get<CompanyData>(`/${kind}/${id}`),
  filters: () => http.get<FiltersMeta>('/meta/filters'),
  suggest: (q: string, signal?: AbortSignal) => http.get<{ items: SuggestItem[]; total: number }>('/search/suggest', { q }, signal),
};

// ---------------------------------------------------------------------------
// Отзывы
// ---------------------------------------------------------------------------
export const reviewsApi = {
  create: (gameId: number, payload: { rating: number; text: string }) =>
    http.post<{ review: Review; game: { id: number; rating: number; reviewsCount: number } }>(
      `/games/${gameId}/reviews`,
      payload,
    ),
  update: (id: number, payload: { rating?: number; text?: string }) =>
    http.patch<{ review: Review; game: { id: number; rating: number; reviewsCount: number } }>(`/reviews/${id}`, payload),
  remove: (id: number) => http.delete<void>(`/reviews/${id}`),
};

// ---------------------------------------------------------------------------
// Модерация
// ---------------------------------------------------------------------------
export const moderationApi = {
  list: (query: { status?: 'published' | 'hidden' | 'all'; q?: string; page?: number }) =>
    http.get<Paged<ModerationRow>>('/moderation/reviews', query),
  hide: (id: number, reason: string) =>
    http.post<{ review: Review }>(`/moderation/reviews/${id}/hide`, { reason }),
  restore: (id: number) => http.post<{ review: Review }>(`/moderation/reviews/${id}/restore`),
};

// ---------------------------------------------------------------------------
// Админка
// ---------------------------------------------------------------------------
type AdminListQuery = { q?: string; page?: number; sort?: string; perPage?: number };

export const adminApi = {
  summary: () => http.get<AdminSummary>('/admin/summary'),

  games: (query: AdminListQuery) => http.get<Paged<AdminGameRow>>('/admin/games', query),
  game: (id: number) =>
    http.get<{ game: AdminGameForm }>(`/admin/games/${id}`).then((data) => data.game),
  createGame: (payload: AdminGameForm) => http.post<{ game: AdminGameRow }>('/admin/games', payload),
  updateGame: (id: number, payload: AdminGameForm) => http.patch<{ game: AdminGameRow }>(`/admin/games/${id}`, payload),
  deleteGame: (id: number) => http.delete<void>(`/admin/games/${id}`),

  genres: (query: AdminListQuery) => http.get<Paged<AdminGenreRow>>('/admin/genres', query),
  createGenre: (payload: { name: string; description: string | null }) =>
    http.post<{ genre: AdminGenreRow }>('/admin/genres', payload),
  updateGenre: (id: number, payload: { name: string; description: string | null }) =>
    http.patch<{ genre: AdminGenreRow }>(`/admin/genres/${id}`, payload),
  deleteGenre: (id: number) => http.delete<void>(`/admin/genres/${id}`),

  platforms: (query: AdminListQuery) => http.get<Paged<AdminPlatformRow>>('/admin/platforms', query),
  createPlatform: (payload: { name: string; manufacturer: string | null }) =>
    http.post<{ platform: AdminPlatformRow }>('/admin/platforms', payload),
  updatePlatform: (id: number, payload: { name: string; manufacturer: string | null }) =>
    http.patch<{ platform: AdminPlatformRow }>(`/admin/platforms/${id}`, payload),
  deletePlatform: (id: number) => http.delete<void>(`/admin/platforms/${id}`),

  developers: (query: AdminListQuery) => http.get<Paged<AdminCompanyRow>>('/admin/developers', query),
  createDeveloper: (payload: { name: string; country: string | null; website: string | null }) =>
    http.post<{ company: AdminCompanyRow }>('/admin/developers', payload),
  updateDeveloper: (id: number, payload: { name: string; country: string | null; website: string | null }) =>
    http.patch<{ company: AdminCompanyRow }>(`/admin/developers/${id}`, payload),
  deleteDeveloper: (id: number) => http.delete<void>(`/admin/developers/${id}`),

  publishers: (query: AdminListQuery) => http.get<Paged<AdminCompanyRow>>('/admin/publishers', query),
  createPublisher: (payload: { name: string; country: string | null; website: string | null }) =>
    http.post<{ company: AdminCompanyRow }>('/admin/publishers', payload),
  updatePublisher: (id: number, payload: { name: string; country: string | null; website: string | null }) =>
    http.patch<{ company: AdminCompanyRow }>(`/admin/publishers/${id}`, payload),
  deletePublisher: (id: number) => http.delete<void>(`/admin/publishers/${id}`),

  users: (query: AdminListQuery) => http.get<Paged<AdminUserRow>>('/admin/users', query),
  setRole: (id: number, role: Role) => http.patch<{ user: AdminUserRow }>(`/admin/users/${id}/role`, { role }),
  deleteUser: (id: number) => http.delete<void>(`/admin/users/${id}`),
};
