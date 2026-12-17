export type FieldErrors = Record<string, string>;

const LOGIN_RE = /^[A-Za-z0-9_-]{3,50}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const URL_RE = /^https?:\/\/.+/i;

export function validateLogin(login: string): string | undefined {
  if (!LOGIN_RE.test(login.trim())) return 'Логин от 3 до 50 символов: латиница, цифры, _ и -';
  return undefined;
}

export function validateEmail(email: string): string | undefined {
  const value = email.trim();
  if (value.length < 5 || value.length > 100 || !EMAIL_RE.test(value)) return 'Введите корректный e-mail';
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (password.length < 8 || password.length > 64) return 'Пароль от 8 до 64 символов';
  return undefined;
}

export function validateAuthForm(mode: 'login' | 'register', values: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};

  if (mode === 'login') {
    if (!values.login?.trim()) errors.login = 'Введите логин или e-mail';
    if (!values.password) errors.password = 'Введите пароль';
    return errors;
  }

  const loginError = validateLogin(values.login ?? '');
  if (loginError) errors.login = loginError;

  const emailError = validateEmail(values.email ?? '');
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(values.password ?? '');
  if (passwordError) errors.password = passwordError;

  if (values.password !== values.passwordConfirm) errors.passwordConfirm = 'Пароли не совпадают';

  return errors;
}

export function validateReview(values: { rating: number; text: string }): FieldErrors {
  const errors: FieldErrors = {};
  const text = values.text.trim();

  if (!Number.isInteger(values.rating) || values.rating < 1 || values.rating > 5) {
    errors.rating = 'Поставьте оценку от 1 до 5';
  }
  if (text.length < 12 || text.length > 1000) {
    errors.text = 'Отзыв от 12 до 1000 символов';
  }
  return errors;
}

export function validateGameForm(values: {
  title: string;
  slug: string;
  releaseDate: string;
  trailerUrl: string | null;
  coverUrl: string | null;
  developerId: number | null;
  publisherId: number | null;
}): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.title.trim() || values.title.trim().length > 200) errors.title = 'Укажите название игры';
  if (!SLUG_RE.test(values.slug) || values.slug.length < 3 || values.slug.length > 140) {
    errors.slug = 'Slug: латиница, цифры и дефис';
  }

  const date = new Date(values.releaseDate);
  const year = date.getFullYear();
  if (!values.releaseDate || Number.isNaN(date.getTime()) || year < 1950 || year > 2100) {
    errors.releaseDate = 'Укажите корректную дату';
  }

  if (values.trailerUrl && !URL_RE.test(values.trailerUrl)) {
    errors.trailerUrl = 'Ссылка должна начинаться с http:// или https://';
  }
  if (values.coverUrl && !URL_RE.test(values.coverUrl) && !values.coverUrl.startsWith('/')) {
    errors.coverUrl = 'Укажите корректный адрес обложки';
  }
  if (!values.developerId) errors.developerId = 'Выберите разработчика';
  if (!values.publisherId) errors.publisherId = 'Выберите издателя';

  return errors;
}

export function validateCompany(values: { name: string; country: string; website: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.name.trim() || values.name.trim().length > 120) errors.name = 'Укажите название';
  if (values.country.length > 80) errors.country = 'Не больше 80 символов';
  if (values.website && !URL_RE.test(values.website)) {
    errors.website = 'Ссылка должна начинаться с http:// или https://';
  }
  return errors;
}

export function validateReason(reason: string): string | undefined {
  const value = reason.trim();
  if (value.length < 3 || value.length > 300) return 'Опишите причину';
  return undefined;
}
