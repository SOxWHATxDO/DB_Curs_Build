import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { reviewsApi, usersApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { MyReview, Role } from '../api/types';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { ReviewsSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../hooks/useToast';
import { AVATARS } from '../lib/constants';
import { formatDate, formatDateTime, formatRating, reviewsLabel } from '../lib/format';
import { validateEmail, validatePassword, type FieldErrors } from '../lib/validation';

const ROLE_LABEL: Record<Role, string> = {
  user: 'Пользователь',
  moderator: 'Модератор',
  admin: 'Администратор',
};

export function ProfilePage() {
  useDocumentTitle('Профиль — NEON VAULT');
  const { user, logout, updateProfile } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const reviewsRef = useRef<HTMLElement>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MyReview | null>(null);

  const [email, setEmail] = useState(user?.email ?? '');
  const [avatar, setAvatar] = useState(user?.avatar ?? AVATARS[0]);
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [profileBusy, setProfileBusy] = useState(false);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [passwordBusy, setPasswordBusy] = useState(false);

  const reviewsQuery = useQuery({ queryKey: qk.myReviews, queryFn: usersApi.myReviews });

  useEffect(() => {
    if (searchParams.get('tab') === 'reviews') {
      reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [searchParams]);

  useEffect(() => {
    if (!editOpen) return;
    setEmail(user?.email ?? '');
    setAvatar(user?.avatar ?? AVATARS[0]);
    setProfileErrors({});
  }, [editOpen, user]);

  if (!user) return null;

  const saveProfile = async () => {
    const errors: FieldErrors = {};
    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;
    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      return;
    }

    setProfileBusy(true);
    try {
      await updateProfile({ email: email.trim(), avatar });
      notify('Профиль обновлён');
      setEditOpen(false);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setProfileErrors({ email: 'Такой e-mail уже зарегистрирован' });
      } else if (error instanceof ApiError && error.fields) {
        setProfileErrors(error.fields);
      } else {
        notify('Не удалось сохранить. Попробуйте ещё раз', 'error');
      }
    } finally {
      setProfileBusy(false);
    }
  };

  const savePassword = async () => {
    const errors: FieldErrors = {};
    if (!passwords.current) errors.currentPassword = 'Введите текущий пароль';
    const nextError = validatePassword(passwords.next);
    if (nextError) errors.newPassword = nextError;
    if (passwords.next !== passwords.confirm) errors.newPasswordConfirm = 'Пароли не совпадают';
    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      return;
    }

    setPasswordBusy(true);
    try {
      await usersApi.changePassword({
        currentPassword: passwords.current,
        newPassword: passwords.next,
        newPasswordConfirm: passwords.confirm,
      });
      notify('Пароль изменён');
      setPasswordOpen(false);
      setPasswords({ current: '', next: '', confirm: '' });
      setPasswordErrors({});
    } catch (error) {
      if (error instanceof ApiError && error.fields) setPasswordErrors(error.fields);
      else if (error instanceof ApiError && error.status === 422) setPasswordErrors({ currentPassword: 'Неверный текущий пароль' });
      else notify('Не удалось изменить пароль', 'error');
    } finally {
      setPasswordBusy(false);
    }
  };

  const deleteReview = async () => {
    if (!deleteTarget) return;
    try {
      await reviewsApi.remove(deleteTarget.id);
      notify('Отзыв удалён');
      setDeleteTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.myReviews }),
        queryClient.invalidateQueries({ queryKey: qk.home }),
        queryClient.invalidateQueries({ queryKey: ['reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['top'] }),
      ]);
    } catch {
      notify('Не удалось удалить отзыв', 'error');
    }
  };

  const reviews = reviewsQuery.data?.items ?? [];

  return (
    <div className="container page profile-page">
      <h1 className="page__title">Профиль</h1>

      <section className="profile-card" aria-label="Данные пользователя">
        <div className="profile-card__avatar">
          {user.avatar ? (
            <img src={user.avatar} alt="" width={72} height={72} />
          ) : (
            <span className="avatar-fallback avatar-fallback--lg">{user.login.charAt(0)}</span>
          )}
        </div>

        <div className="profile-card__info">
          <p className="profile-card__login">{user.login}</p>
          <p className="profile-card__email">{user.email}</p>
          <p className="profile-card__meta">
            {ROLE_LABEL[user.role]} · с {formatDateTime(user.registeredAt)}
          </p>
        </div>

        <div className="profile-card__actions">
          <button type="button" className="btn btn--ghost" onClick={() => setEditOpen(true)}>Изменить профиль</button>
          <button type="button" className="btn btn--ghost" onClick={() => setPasswordOpen(true)}>Сменить пароль</button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
          >
            Выйти
          </button>
        </div>
      </section>

      <section className="profile-reviews" ref={reviewsRef} aria-labelledby="my-reviews-title">
        <h2 className="section-head__title" id="my-reviews-title">
          Мои отзывы{reviews.length > 0 ? ` · ${reviewsLabel(reviews.length)}` : ''}
        </h2>

        {reviewsQuery.isLoading && <ReviewsSkeleton />}
        {reviewsQuery.isError && <ErrorState onRetry={() => void reviewsQuery.refetch()} />}

        {!reviewsQuery.isLoading && !reviewsQuery.isError && reviews.length === 0 && (
          <EmptyState
            title="Вы ещё не оставили отзывов"
            text="Найдите игру в каталоге и оцените её."
            action={<Link className="btn btn--lime" to="/catalog">Открыть каталог</Link>}
          />
        )}

        <div className="review-list">
          {reviews.map((review) => (
            <article className="review" key={review.id}>
              <header className="review__head">
                <div className="review__who">
                  <Link className="review__game-link" to={`/game/${review.game.slug}`}>{review.game.title}</Link>
                  <span className="review__date">{formatDate(review.publishedAt)}</span>
                </div>
                <div className="review__score">
                  <span className="review__value">★ {formatRating(review.rating)}</span>
                </div>
              </header>

              <p className="review__text">{review.text}</p>

              <footer className="review__foot">
                <span className={`status status--${review.status}`}>
                  {review.status === 'published' ? 'Опубликован' : 'Скрыт'}
                </span>
                {review.status === 'hidden' && review.moderationReason && (
                  <span className="review__reason">Причина: {review.moderationReason}</span>
                )}
                <span className="review__actions">
                  <Link className="btn btn--ghost btn--xs" to={`/game/${review.game.slug}`}>Открыть игру</Link>
                  <Link className="btn btn--ghost btn--xs" to={`/game/${review.game.slug}?tab=reviews&write=1`}>Изменить</Link>
                  <button type="button" className="btn btn--danger btn--xs" onClick={() => setDeleteTarget(review)}>Удалить</button>
                </span>
              </footer>
            </article>
          ))}
        </div>
      </section>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Изменить профиль"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setEditOpen(false)} disabled={profileBusy}>Отмена</button>
            <button type="button" className="btn btn--lime" onClick={saveProfile} disabled={profileBusy}>
              {profileBusy && <span className="spinner" aria-hidden="true" />}
              Сохранить
            </button>
          </>
        }
      >
        <div className="profile-form">
          <Input
            label="E-mail"
            type="email"
            value={email}
            error={profileErrors.email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <fieldset className="avatar-picker">
            <legend className="field__label">Аватар</legend>
            <div className="avatar-picker__grid">
              {AVATARS.map((url) => (
                <label key={url} className={`avatar-picker__item${avatar === url ? ' is-active' : ''}`}>
                  <input
                    type="radio"
                    name="avatar"
                    value={url}
                    checked={avatar === url}
                    onChange={() => setAvatar(url)}
                  />
                  <img src={url} alt="" width={56} height={56} />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Modal>

      <Modal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title="Сменить пароль"
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setPasswordOpen(false)} disabled={passwordBusy}>Отмена</button>
            <button type="button" className="btn btn--lime" onClick={savePassword} disabled={passwordBusy}>
              {passwordBusy && <span className="spinner" aria-hidden="true" />}
              Сохранить
            </button>
          </>
        }
      >
        <div className="profile-form">
          <Input
            label="Текущий пароль"
            type="password"
            autoComplete="current-password"
            value={passwords.current}
            error={passwordErrors.currentPassword}
            onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))}
          />
          <Input
            label="Новый пароль"
            type="password"
            autoComplete="new-password"
            value={passwords.next}
            error={passwordErrors.newPassword}
            hint="От 8 до 64 символов"
            onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))}
          />
          <Input
            label="Повтор нового пароля"
            type="password"
            autoComplete="new-password"
            value={passwords.confirm}
            error={passwordErrors.newPasswordConfirm}
            onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить отзыв?"
        text="Это действие нельзя отменить."
        onConfirm={deleteReview}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
