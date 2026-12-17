import { useEffect, useId, useState } from 'react';

type Option = { id: number; name: string };

type CompanySelectProps = {
  label: string;
  value: number | undefined;
  options: Option[];
  placeholder: string;
  onChange: (id: number | undefined) => void;
};

/** Селект с поиском: нативный input + datalist, без сторонних библиотек. */
export function CompanySelect({ label, value, options, placeholder, onChange }: CompanySelectProps) {
  const listId = useId();
  const selected = options.find((option) => option.id === value);
  const [text, setText] = useState(selected?.name ?? '');

  useEffect(() => {
    setText(options.find((option) => option.id === value)?.name ?? '');
  }, [value, options]);

  return (
    <div className="field">
      <label className="field__label" htmlFor={`${listId}-input`}>{label}</label>
      <input
        id={`${listId}-input`}
        className="input"
        list={listId}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const match = options.find((option) => option.name === next);
          if (match) onChange(match.id);
          else if (next.trim() === '') onChange(undefined);
        }}
        onBlur={() => {
          if (text.trim() === '') onChange(undefined);
          else if (!options.some((option) => option.name === text)) setText(selected?.name ?? '');
        }}
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option.id} value={option.name} />
        ))}
      </datalist>
    </div>
  );
}
