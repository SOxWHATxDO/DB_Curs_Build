// DTO API NEON VAULT.
// Имена полей совпадают с контрактом server/src (раздел 8 ТЗ): camelCase, ISO-даты.

export type Role = 'user' | 'moderator' | 'admin';
export type ReviewStatus = 'published' | 'hidden';

export type User = {
  id: number;
  login: string;
  email: string;
  role: Role;
  avatar: string | null;
  registeredAt: string;
};

export type CompanyRef = {
  id: number;
  name: string;
  country: string | null;
  website: string | null;
};

export type GenreRef = { id: number; name: string };
export type PlatformRef = { id: number; name: string };

export type GameCard = {
  id: number;
  slug: string;
  title: string;
  year: number;
  coverUrl: string | null;
  rating: number;
  reviewsCount: number;
  genres: GenreRef[];
};

export type Requirements = {
  os: string | null;
  cpu: string | null;
  ram: string | null;
  gpu: string | null;
  disk: string | null;
};

export type GameDetail = {
  id: number;
  slug: string;
  title: string;
  year: number;
  releaseDate: string;
  description: string;
  trailerUrl: string | null;
  coverUrl: string | null;
  rating: number;
  reviewsCount: number;
  developer: CompanyRef;
  publisher: CompanyRef;
  genres: GenreRef[];
  platforms: PlatformRef[];
  requirements: {
    minimum: Requirements | null;
    recommended: Requirements | null;
  } | null;
  ratingDistribution: Record<'1' | '2' | '3' | '4' | '5', number>;
  myReview: Review | null;
  canReview: boolean;
};

export type Review = {
  id: number;
  rating: number;
  text: string;
  publishedAt: string;
  status: ReviewStatus;
  author: { id: number; login: string; avatar: string | null };
  game: { id: number; slug: string; title: string };
  isOwn: boolean;
  canModerate: boolean;
  moderationReason: string | null;
};

export type Paged<T> = {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
};

export type HomeData = {
  featured: (GameCard & {
    description: string;
    trailerUrl: string | null;
    developer: { id: number; name: string };
    platforms: PlatformRef[];
  }) | null;
  top: GameCard[];
  new: GameCard[];
  discussed: GameCard[];
  genres: { id: number; name: string; gamesCount: number }[];
};

export type TopData = { items: GameCard[] };

export type ReleaseRow = {
  id: number;
  slug: string;
  title: string;
  releaseDate: string;
  rating: number;
  developer: string;
  publisher: string;
};

export type ReleasesData = {
  groups: { year: number; items: ReleaseRow[] }[];
  summary: { games: number; yearFrom: number | null; yearTo: number | null };
  total: number;
};

export type CompanyData = {
  company: CompanyRef & { gamesCount: number; avgRating: number };
  games: GameCard[];
};

export type FiltersMeta = {
  genres: { id: number; name: string; gamesCount: number }[];
  platforms: { id: number; name: string; gamesCount: number }[];
  years: { min: number | null; max: number | null };
  developers: { id: number; name: string }[];
  publishers: { id: number; name: string }[];
};

export type SuggestItem = {
  id: number;
  slug: string;
  title: string;
  year: number;
  coverUrl: string | null;
  rating: number;
};

export type CatalogQuery = {
  q?: string;
  genre?: number;
  platform?: number;
  yearFrom?: number;
  yearTo?: number;
  ratingMin?: number;
  developer?: number;
  publisher?: number;
  sort?: 'rating' | 'newest' | 'title' | 'reviews';
  page?: number;
  perPage?: number;
};

export type ReviewSort = 'newest' | 'oldest' | 'highest' | 'lowest';

export type MyReview = Review & { game: { id: number; slug: string; title: string; coverUrl: string | null; year: number } };

export type AdminSummary = {
  games: number;
  genres: number;
  platforms: number;
  developers: number;
  publishers: number;
  users: number;
  reviews: number;
  hiddenReviews: number;
};

export type AdminGameRow = {
  id: number;
  title: string;
  slug: string;
  releaseDate: string;
  coverUrl: string | null;
  rating: number;
  reviewsCount: number;
  developer: { id: number; name: string };
  publisher: { id: number; name: string };
};

export type AdminGameForm = {
  id?: number;
  title: string;
  slug: string;
  releaseDate: string;
  description: string;
  trailerUrl: string | null;
  coverUrl: string | null;
  developerId: number | null;
  publisherId: number | null;
  genreIds: number[];
  platformIds: number[];
  requirements: {
    minimum: Requirements | null;
    recommended: Requirements | null;
  };
  rating?: number;
  reviewsCount?: number;
};

export type AdminGenreRow = { id: number; name: string; description: string | null; gamesCount: number };
export type AdminPlatformRow = { id: number; name: string; manufacturer: string | null; gamesCount: number };
export type AdminCompanyRow = {
  id: number;
  name: string;
  country: string | null;
  website: string | null;
  gamesCount: number;
};
export type AdminUserRow = {
  id: number;
  login: string;
  email: string;
  role: Role;
  avatar: string | null;
  registeredAt: string;
  reviewsCount: number;
};
export type ModerationRow = Review & {
  moderatedBy: { id: number; login: string } | null;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
};
