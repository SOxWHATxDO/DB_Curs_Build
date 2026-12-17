import type { ReviewSort } from '../api/types';

export const PAGE_SIZE = 24;
export const ADMIN_PAGE_SIZE = 20;
export const MODERATION_PAGE_SIZE = 20;
export const REVIEWS_PAGE_SIZE = 10;

export const SORT_OPTIONS = [
  { value: 'rating', label: 'По рейтингу' },
  { value: 'newest', label: 'Сначала новые' },
  { value: 'title', label: 'По названию' },
  { value: 'reviews', label: 'По числу отзывов' },
] as const;

export const REVIEW_SORT_OPTIONS: { value: ReviewSort; label: string }[] = [
  { value: 'newest', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
  { value: 'highest', label: 'Сначала высокие' },
  { value: 'lowest', label: 'Сначала низкие' },
];

export const RATING_FILTERS = [
  { value: '', label: 'Любой' },
  { value: '3', label: '3,0 и выше' },
  { value: '3.5', label: '3,5 и выше' },
  { value: '4', label: '4,0 и выше' },
  { value: '4.5', label: '4,5 и выше' },
] as const;

export const MODERATION_REASONS = ['Спам', 'Оскорбления', 'Не по теме', 'Спойлеры', 'Другое'] as const;

export const AVATARS = [
  '/assets/avatars/avatar-1.png',
  '/assets/avatars/avatar-2.png',
  '/assets/avatars/avatar-3.png',
  '/assets/avatars/avatar-4.png',
  '/assets/avatars/avatar-5.png',
  '/assets/avatars/avatar-6.png',
];

export const RATING_VALUES = [5, 4, 3, 2, 1] as const;

export const NAV_LINKS = [
  { to: '/catalog', label: 'Каталог', match: ['/catalog', '/game'] },
  { to: '/top', label: 'Топ-10', match: ['/top'] },
  { to: '/releases', label: 'Хронология', match: ['/releases'] },
  { to: '/about', label: 'О проекте', match: ['/about'] },
] as const;
