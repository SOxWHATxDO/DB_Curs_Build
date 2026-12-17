import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useUI } from '../hooks/useUI';
import { validateAuthForm, type FieldErrors } from '../lib/validation';
import { Input } from './ui/Field';
import { Modal } from './ui/Modal';

type Mode = 'login' | 'register';

export function AuthModal() {
  const { authModal, closeAuth } = useUI();
  const { login, register } = useAuth();
  const { notify } = useToast();
  const [mode, setMode] = useState<Mode>(authModal.mode);
  const [values, setValues] = useState({ login: '', email: '', password: '', passwordConfirm: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (authModal.open) {
      setMode(authModal.mode);
      setErrors({});
      setFormError(null);
    }
  }, [authModal.open, authModal.mode]);

  const update = (field: keyof typeof values, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateAuthForm(mode, values);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      if (mode === 'login') {
        await login(values.login.trim(), values.password);
        notify('Добро пожаловать');
      } else {
        await register({
          login: values.login.trim(),
          email: values.email.trim(),
          password: values.password,
          passwordConfirm: values.passwordConfirm,
        });
        notify('Добро пожаловать');
      }
      const onSuccess = authModal.onSuccess;
      closeAuth();
      setValues({ login: '', email: '', password: '', passwordConfirm: '' });
      onSuccess?.();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) setFormError('Неверный логин или пароль');
        else if (error.code === 'LOGIN_TAKEN') setErrors({ login: 'Такой логин уже занят' });
        else if (error.code === 'EMAIL_TAKEN') setErrors({ email: 'Такой e-mail уже зарегистрирован' });
        else if (error.fields) setErrors(error.fields);
        else setFormError(error.message);
      } else {
        setFormError('Не удалось сохранить. Попробуйте ещё раз');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={authModal.open}
      onClose={closeAuth}
      size="sm"
      title={mode === 'login' ? 'Вход' : 'Регистрация'}
      description={mode === 'login' ? 'Войдите, чтобы оставлять отзывы.' : 'Аккаунт нужен для отзывов и профиля.'}
    >
      <div className="auth-tabs" role="tablist" aria-label="Вход или регистрация">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`auth-tabs__tab${mode === 'login' ? ' is-active' : ''}`}
          onClick={() => {
            setMode('login');
            setErrors({});
            setFormError(null);
          }}
        >
          Вход
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={`auth-tabs__tab${mode === 'register' ? ' is-active' : ''}`}
          onClick={() => {
            setMode('register');
            setErrors({});
            setFormError(null);
          }}
        >
          Регистрация
        </button>
      </div>

      <form className="auth-form" onSubmit={submit} noValidate>
        <Input
          label={mode === 'login' ? 'Логин или e-mail' : 'Логин'}
          name="login"
          autoComplete="username"
          value={values.login}
          error={errors.login}
          onChange={(event) => update('login', event.target.value)}
          autoFocus
        />

        {mode === 'register' && (
          <Input
            label="E-mail"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
            onChange={(event) => update('email', event.target.value)}
          />
        )}

        <Input
          label="Пароль"
          name="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={values.password}
          error={errors.password}
          hint={mode === 'register' ? 'От 8 до 64 символов' : undefined}
          onChange={(event) => update('password', event.target.value)}
        />

        {mode === 'register' && (
          <Input
            label="Повтор пароля"
            name="passwordConfirm"
            type="password"
            autoComplete="new-password"
            value={values.passwordConfirm}
            error={errors.passwordConfirm}
            onChange={(event) => update('passwordConfirm', event.target.value)}
          />
        )}

        {formError && <p className="form-error" role="alert">{formError}</p>}

        <button type="submit" className="btn btn--lime btn--block" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
        </button>
      </form>
    </Modal>
  );
}
