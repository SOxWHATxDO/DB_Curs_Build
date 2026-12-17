import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

type FieldShellProps = {
  label?: string;
  error?: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
};

function FieldShell({ label, error, hint, htmlFor, children, className = '' }: FieldShellProps) {
  return (
    <div className={`field ${className}`.trim()}>
      {label && <label className="field__label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && !error && <p className="field__hint">{hint}</p>}
      {error && <p className="field__error" id={`${htmlFor}-error`}>{error}</p>}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  hint?: string;
};

export function Input({ label, error, hint, className = '', id, ...props }: InputProps) {
  const generated = useId();
  const inputId = id ?? generated;
  return (
    <FieldShell label={label} error={error} hint={hint} htmlFor={inputId}>
      <input
        {...props}
        id={inputId}
        className={`input${error ? ' is-invalid' : ''} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
    </FieldShell>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  error?: string;
  hint?: string;
};

export function Textarea({ label, error, hint, className = '', id, ...props }: TextareaProps) {
  const generated = useId();
  const areaId = id ?? generated;
  return (
    <FieldShell label={label} error={error} hint={hint} htmlFor={areaId}>
      <textarea
        {...props}
        id={areaId}
        className={`input textarea${error ? ' is-invalid' : ''} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${areaId}-error` : undefined}
      />
    </FieldShell>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  error?: string;
  hint?: string;
  options: { value: string | number; label: string }[];
  placeholder?: string;
};

export function Select({ label, error, hint, className = '', id, options, placeholder, ...props }: SelectProps) {
  const generated = useId();
  const selectId = id ?? generated;
  return (
    <FieldShell label={label} error={error} hint={hint} htmlFor={selectId}>
      <select
        {...props}
        id={selectId}
        className={`input select${error ? ' is-invalid' : ''} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${selectId}-error` : undefined}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

type CheckboxProps = InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
};

export function Checkbox({ label, className = '', id, ...props }: CheckboxProps) {
  const generated = useId();
  const boxId = id ?? generated;
  return (
    <label className={`checkbox ${className}`.trim()} htmlFor={boxId}>
      <input {...props} id={boxId} type="checkbox" className="checkbox__input" />
      <span className="checkbox__label">{label}</span>
    </label>
  );
}
