import React from 'react';
import type { FormFields } from '../../hooks/useFormFields';

interface FormFieldProps<Field extends string> {
  form: FormFields<Field>;
  field: Field;
  label: string;
  optional?: boolean;
  className?: string;
  /** Shown left of the control, in one frame with it (the country's flag). */
  before?: React.ReactNode;
  /**
   * The control: an input, select or textarea with only what is its own
   * (type, options, length). Its id, name, value, change and problem are
   * filled in here.
   */
  children: React.ReactElement<
    React.AriaAttributes & {
      id?: string;
      name?: string;
      value?: string;
      onChange?: ReturnType<FormFields<Field>['set']>;
    }
  >;
}

/** A label, its control and, right under it, the problem with what is typed. */
export default function FormField<Field extends string>({
  form,
  field,
  label,
  optional = false,
  className = '',
  before = undefined,
  children,
}: FormFieldProps<Field>) {
  const id = `${form.prefix}-${field}`;
  const error = form.errors[field];
  const control = React.cloneElement(children, {
    id,
    name: field,
    value: form.values[field],
    onChange: form.set(field),
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  });
  return (
    <div className={`sailor-form-field ${className}`.trim()}>
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- tied by htmlFor to the control */}
      <label htmlFor={id}>
        {label}
        {optional && <span className="sailor-edit-optional"> (optional)</span>}
      </label>
      {before ? (
        <div className="sailor-edit-country">
          {before}
          {control}
        </div>
      ) : (
        control
      )}
      {error && (
        <span className="sailor-edit-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
