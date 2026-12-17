import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client';
import { adminApi } from '../../api/endpoints';
import type { AdminGameForm as AdminGameFormData, FiltersMeta, Requirements } from '../../api/types';
import { useToast } from '../../hooks/useToast';
import { formatRating } from '../../lib/format';
import { slugify } from '../../lib/slugify';
import { validateGameForm, type FieldErrors } from '../../lib/validation';
import { Checkbox, Input, Select, Textarea } from '../ui/Field';
import { Modal } from '../ui/Modal';

type AdminGameFormProps = {
  open: boolean;
  initial: AdminGameFormData | null;
  meta: FiltersMeta | undefined;
  onClose: () => void;
  onSaved: () => void;
};

const EMPTY_REQUIREMENTS: Requirements = { os: '', cpu: '', ram: '', gpu: '', disk: '' };

function requirementsOf(value: Requirements | null): Requirements {
  return value ?? EMPTY_REQUIREMENTS;
}

function compactRequirements(value: Requirements): Requirements | null {
  const entries = Object.entries(value).filter(([, field]) => field && field.trim());
  return entries.length ? value : null;
}

export function AdminGameForm({ open, initial, meta, onClose, onSaved }: AdminGameFormProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<AdminGameFormData>({
    title: '',
    slug: '',
    releaseDate: '',
    description: '',
    trailerUrl: '',
    coverUrl: '',
    developerId: null,
    publisherId: null,
    genreIds: [],
    platformIds: [],
    requirements: { minimum: null, recommended: null },
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        ...initial,
        trailerUrl: initial.trailerUrl ?? '',
        coverUrl: initial.coverUrl ?? '',
        requirements: {
          minimum: requirementsOf(initial.requirements.minimum),
          recommended: requirementsOf(initial.requirements.recommended),
        },
      });
      setSlugTouched(true);
    } else {
      setForm({
        title: '',
        slug: '',
        releaseDate: '',
        description: '',
        trailerUrl: '',
        coverUrl: '',
        developerId: meta?.developers[0]?.id ?? null,
        publisherId: meta?.publishers[0]?.id ?? null,
        genreIds: [],
        platformIds: [],
        requirements: { minimum: { ...EMPTY_REQUIREMENTS }, recommended: { ...EMPTY_REQUIREMENTS } },
      });
      setSlugTouched(false);
    }
    setErrors({});
  }, [open, initial, meta]);

  const update = <K extends keyof AdminGameFormData>(key: K, value: AdminGameFormData[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key as string]) return current;
      const next = { ...current };
      delete next[key as string];
      return next;
    });
  };

  const updateRequirement = (kind: 'minimum' | 'recommended', field: keyof Requirements, value: string) => {
    setForm((current) => ({
      ...current,
      requirements: {
        ...current.requirements,
        [kind]: { ...requirementsOf(current.requirements[kind]), [field]: value },
      },
    }));
  };

  const submit = async () => {
    const validation = validateGameForm({
      title: form.title,
      slug: form.slug,
      releaseDate: form.releaseDate,
      trailerUrl: form.trailerUrl || null,
      coverUrl: form.coverUrl || null,
      developerId: form.developerId,
      publisherId: form.publisherId,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    const payload: AdminGameFormData = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      trailerUrl: form.trailerUrl?.trim() || null,
      coverUrl: form.coverUrl?.trim() || null,
      requirements: {
        minimum: compactRequirements(requirementsOf(form.requirements.minimum)),
        recommended: compactRequirements(requirementsOf(form.requirements.recommended)),
      },
    };

    setBusy(true);
    try {
      if (form.id) {
        await adminApi.updateGame(form.id, payload);
        notify('Игра обновлена');
      } else {
        await adminApi.createGame(payload);
        notify('Игра добавлена');
      }
      onSaved();
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields) setErrors(error.fields);
        if (error.code === 'VALIDATION_ERROR' && !error.fields) notify(error.message, 'error');
        if (error.status === 409) {
          setErrors((current) => ({ ...current, slug: error.message }));
          notify(error.message, 'error');
        }
      } else {
        notify('Не удалось сохранить. Попробуйте ещё раз', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const developerOptions = (meta?.developers ?? []).map((item) => ({ value: item.id, label: item.name }));
  const publisherOptions = (meta?.publishers ?? []).map((item) => ({ value: item.id, label: item.name }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={form.id ? 'Изменить игру' : 'Новая игра'}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>Отмена</button>
          <button type="button" className="btn btn--lime" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Сохранить
          </button>
        </>
      }
    >
      <div className="admin-form">
        <div className="admin-form__grid">
          <Input
            label="Название"
            value={form.title}
            error={errors.title}
            onChange={(event) => {
              const title = event.target.value;
              setForm((current) => ({
                ...current,
                title,
                slug: slugTouched ? current.slug : slugify(title),
              }));
            }}
          />

          <Input
            label="Slug"
            value={form.slug}
            error={errors.slug}
            hint="Латиница, цифры и дефис"
            onChange={(event) => {
              setSlugTouched(true);
              update('slug', event.target.value.toLowerCase());
            }}
          />

          <Input
            label="Дата выхода"
            type="date"
            value={form.releaseDate}
            error={errors.releaseDate}
            onChange={(event) => update('releaseDate', event.target.value)}
          />

          <Select
            label="Разработчик"
            value={form.developerId ?? ''}
            error={errors.developerId}
            options={developerOptions}
            placeholder="Выберите"
            onChange={(event) => update('developerId', event.target.value ? Number(event.target.value) : null)}
          />

          <Select
            label="Издатель"
            value={form.publisherId ?? ''}
            error={errors.publisherId}
            options={publisherOptions}
            placeholder="Выберите"
            onChange={(event) => update('publisherId', event.target.value ? Number(event.target.value) : null)}
          />

          <Input
            label="Обложка"
            value={form.coverUrl ?? ''}
            error={errors.coverUrl}
            placeholder="/assets/games/example.png или https://…"
            onChange={(event) => update('coverUrl', event.target.value)}
          />

          <Input
            label="Трейлер"
            value={form.trailerUrl ?? ''}
            error={errors.trailerUrl}
            placeholder="https://www.youtube.com/watch?v=…"
            onChange={(event) => update('trailerUrl', event.target.value)}
          />

          {form.id && (
            <div className="field">
              <span className="field__label">Рейтинг</span>
              <p className="admin-form__readonly">★ {formatRating(form.rating ?? 0)} из 5</p>
            </div>
          )}
        </div>

        <Textarea
          label="Описание"
          rows={5}
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
        />

        <fieldset className="admin-form__checks">
          <legend className="field__label">Жанры</legend>
          <div className="admin-form__check-grid">
            {(meta?.genres ?? []).map((genre) => (
              <Checkbox
                key={genre.id}
                label={genre.name}
                checked={form.genreIds.includes(genre.id)}
                onChange={(event) =>
                  update(
                    'genreIds',
                    event.target.checked
                      ? [...form.genreIds, genre.id]
                      : form.genreIds.filter((id) => id !== genre.id),
                  )
                }
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="admin-form__checks">
          <legend className="field__label">Платформы</legend>
          <div className="admin-form__check-grid">
            {(meta?.platforms ?? []).map((platform) => (
              <Checkbox
                key={platform.id}
                label={platform.name}
                checked={form.platformIds.includes(platform.id)}
                onChange={(event) =>
                  update(
                    'platformIds',
                    event.target.checked
                      ? [...form.platformIds, platform.id]
                      : form.platformIds.filter((id) => id !== platform.id),
                  )
                }
              />
            ))}
          </div>
        </fieldset>

        <div className="admin-form__requirements">
          {(['minimum', 'recommended'] as const).map((kind) => (
            <fieldset className="requirements-form" key={kind}>
              <legend className="field__label">
                {kind === 'minimum' ? 'Минимальные требования' : 'Рекомендуемые требования'}
              </legend>
              {([
                ['os', 'ОС'],
                ['cpu', 'Процессор'],
                ['ram', 'ОЗУ'],
                ['gpu', 'Видеокарта'],
                ['disk', 'Место на диске'],
              ] as const).map(([field, label]) => (
                <Input
                  key={field}
                  label={label}
                  value={requirementsOf(form.requirements[kind])[field] ?? ''}
                  onChange={(event) => updateRequirement(kind, field, event.target.value)}
                />
              ))}
            </fieldset>
          ))}
        </div>
      </div>
    </Modal>
  );
}
