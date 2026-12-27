import { useRef, useState, type ChangeEvent } from 'react';

type FieldEvent = ChangeEvent<
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
>;

/** What `FormField` needs to know of the form it stands in. */
export interface FormFields<Field extends string> {
  /** Ids are `<prefix>-<field>`. */
  prefix: string;
  values: Record<Field, string>;
  errors: Partial<Record<Field, string>>;
  set: (field: Field) => (event: FieldEvent) => void;
}

/**
 * A form as typed, with the problem of each field. A problem goes away when
 * its field is changed. `refuse` shows the problems found, puts the focus on
 * the first field that has one (in the order of `fields`, looked up inside
 * `formRef`), and says whether there were any.
 */
export default function useFormFields<Field extends string>(
  prefix: string,
  fields: readonly Field[],
  start: () => Record<Field, string>,
) {
  const formRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  const set = (field: Field) => (event: FieldEvent) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  };

  const refuse = (found: Partial<Record<Field, string>>): boolean => {
    const firstBad = fields.find((field) => found[field]);
    if (!firstBad) return false;
    setErrors(found);
    formRef.current
      ?.querySelector<HTMLElement>(`[name="${firstBad}"]`)
      ?.focus();
    return true;
  };

  return { prefix, values, errors, set, refuse, formRef };
}
