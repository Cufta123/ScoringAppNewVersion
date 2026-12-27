import React, { useId, useState } from 'react';

/** A titled group of options in the dialog's left pane. */
export function OptionSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="export-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  disabled = false,
  hint = undefined,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const id = useId();
  return (
    <label className="export-check" htmlFor={id} title={hint}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="export-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * A line of text. When its value falls back to a standard text once it is
 * empty, the field still stays empty until it is left, so that another text
 * can be typed in its place.
 */
export function TextField({
  label,
  value,
  onChange,
  maxLength = 120,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  disabled?: boolean;
}) {
  const id = useId();
  const [emptied, setEmptied] = useState(false);
  return (
    <div className="export-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        value={emptied ? '' : value}
        maxLength={maxLength}
        disabled={disabled}
        onChange={(event) => {
          setEmptied(event.target.value === '');
          onChange(event.target.value);
        }}
        onBlur={() => setEmptied(false)}
      />
    </div>
  );
}
