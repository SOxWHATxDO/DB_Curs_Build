import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client';
import { adminApi } from '../../api/endpoints';
import { useToast } from '../../hooks/useToast';
import { validateCompany, type FieldErrors } from '../../lib/validation';
import { Input, Textarea } from '../ui/Field';
import { Modal } from '../ui/Modal';

export type EntityKind = 'genres' | 'platforms' | 'developers' | 'publishers';

type EntityValues = {
  name: string;
  description: string;
  manufacturer: string;
  country: string;
  website: string;
};

type AdminEntityFormProps = {
  kind: EntityKind;
  open: boolean;
  initial: { id: number; name: string; description?: string | null; manufacturer?: string | null; country?: string | null; website?: string | null } | null;
  onClose: () => void;
  onSaved: () => void;
};

const TITLES: Record<EntityKind, [string, string]> = {
  genres: ['Новый жанр', 'Изменить жанр'],
  platforms: ['Новая платформа', 'Изменить платформу'],
  developers: ['Новый разработчик', 'Изменить разработчика'],
  publishers: ['Новый издатель', 'Изменить издателя'],
};

export function AdminEntityForm({ kind, open, initial, onClose, onSaved }: AdminEntityFormProps) {
  const { notify } = useToast();
  const [values, setValues] = useState<EntityValues>({
    name: '',
    description: '',
    manufacturer: '',
    country: '',
    website: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValues({
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      manufacturer: initial?.manufacturer ?? '',
      country: initial?.country ?? '',
      website: initial?.website ?? '',
    });
    setErrors({});
  }, [open, initial]);

  const update = (field: keyof EntityValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = async () => {
    const errors: FieldErrors = {};

    if (!values.name.trim() || values.name.trim().length > 120) errors.name = 'Укажите название';

    if (kind === 'genres') {
      if (values.description.length > 1000) errors.description = 'Не больше 1000 символов';
    }
    if (kind === 'platforms') {
      if (values.manufacturer.length > 120) errors.manufacturer = 'Не больше 120 символов';
    }
    if (kind === 'developers' || kind === 'publishers') {
      Object.assign(errors, validateCompany(values));
    }

    if (Object.keys(errors).length > 0) {
      setErrors(errors);
      return;
    }

    setBusy(true);
    try {
      if (kind === 'genres') {
        const payload = { name: values.name.trim(), description: values.description.trim() || null };
        if (initial) await adminApi.updateGenre(initial.id, payload);
        else await adminApi.createGenre(payload);
      } else if (kind === 'platforms') {
        const payload = { name: values.name.trim(), manufacturer: values.manufacturer.trim() || null };
        if (initial) await adminApi.updatePlatform(initial.id, payload);
        else await adminApi.createPlatform(payload);
      } else {
        const payload = {
          name: values.name.trim(),
          country: values.country.trim() || null,
          website: values.website.trim() || null,
        };
        if (kind === 'developers') {
          if (initial) await adminApi.updateDeveloper(initial.id, payload);
          else await adminApi.createDeveloper(payload);
        } else {
          if (initial) await adminApi.updatePublisher(initial.id, payload);
          else await adminApi.createPublisher(payload);
        }
      }

      notify(initial ? 'Изменения сохранены' : 'Запись добавлена');
      onSaved();
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields) setErrors(error.fields);
        else notify(error.message, 'error');
      } else {
        notify('Не удалось сохранить. Попробуйте ещё раз', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const [createTitle, editTitle] = TITLES[kind];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={initial ? editTitle : createTitle}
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
        <Input
          label="Название"
          value={values.name}
          error={errors.name}
          onChange={(event) => update('name', event.target.value)}
          autoFocus
        />

        {kind === 'genres' && (
          <Textarea
            label="Описание"
            rows={4}
            value={values.description}
            error={errors.description}
            onChange={(event) => update('description', event.target.value)}
          />
        )}

        {kind === 'platforms' && (
          <Input
            label="Производитель"
            value={values.manufacturer}
            error={errors.manufacturer}
            onChange={(event) => update('manufacturer', event.target.value)}
          />
        )}

        {(kind === 'developers' || kind === 'publishers') && (
          <>
            <Input
              label="Страна"
              value={values.country}
              error={errors.country}
              onChange={(event) => update('country', event.target.value)}
            />
            <Input
              label="Сайт"
              value={values.website}
              error={errors.website}
              placeholder="https://example.com"
              onChange={(event) => update('website', event.target.value)}
            />
          </>
        )}
      </div>
    </Modal>
  );
}
