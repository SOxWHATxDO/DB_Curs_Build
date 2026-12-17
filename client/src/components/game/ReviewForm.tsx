import { useState } from 'react';
import type { FieldErrors } from '../../lib/validation';
import { StarIcon } from '../ui/Icons';

type ReviewFormProps = {
  initial?: { rating: number; text: string };
  submitLabel?: string;
  busy?: boolean;
  errors?: FieldErrors;
  onSubmit: (values: { rating: number; text: string }) => void;
  onCancel?: () => void;
};

export function ReviewForm({ initial, submitLabel = 'Опубликовать', busy, errors = {}, onSubmit, onCancel }: ReviewFormProps) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [text, setText] = useState(initial?.text ?? '');
  const [touched, setTouched] = useState(false);

  const localErrors: FieldErrors = {};
  if (rating < 1 || rating > 5) localErrors.rating = 'Поставьте оценку от 1 до 5';
  const trimmed = text.trim();
  if (trimmed.length < 12 || trimmed.length > 1000) localErrors.text = 'Отзыв от 12 до 1000 символов';

  const shown = { ...localErrors, ...errors };
  const valid = Object.keys(localErrors).length === 0;

  return (
    <form
      className="review-form"
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (!valid || busy) return;
        onSubmit({ rating, text: trimmed });
      }}
    >
      <fieldset className="review-form__rating">
        <legend className="field__label">Оценка</legend>
        <div className="rating-picker">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              className={`rating-picker__star${value <= rating ? ' is-active' : ''}`}
              aria-label={`${value} из 5`}
              aria-pressed={value === rating}
              onClick={() => setRating(value)}
            >
              <StarIcon size={28} filled={value <= rating} />
            </button>
          ))}
          <span className="rating-picker__value">{rating ? `${rating} из 5` : 'Не выбрана'}</span>
        </div>
        {touched && shown.rating && <p className="field__error">{shown.rating}</p>}
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor="review-text">Отзыв</label>
        <textarea
          id="review-text"
          className={`input textarea${touched && shown.text ? ' is-invalid' : ''}`}
          rows={5}
          maxLength={1000}
          value={text}
          placeholder="Что понравилось, что нет — от 12 до 1000 символов"
          onChange={(event) => setText(event.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={touched && Boolean(shown.text)}
        />
        <div className="review-form__hint">
          {touched && shown.text ? <span className="field__error">{shown.text}</span> : <span />}
          <span className="review-form__counter">{text.trim().length} / 1000</span>
        </div>
      </div>

      <div className="review-form__actions">
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
            Отмена
          </button>
        )}
        <button type="submit" className="btn btn--lime" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
