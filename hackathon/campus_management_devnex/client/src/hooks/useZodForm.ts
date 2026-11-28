import { useCallback, useMemo, useState, type FormEvent } from 'react';
import type { ZodType } from 'zod';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export interface UseZodFormOptions<T extends Record<string, unknown>> {
  schema: ZodType<T>;
  initialValues: T;
  onSubmit: (values: T) => void | Promise<void>;
}

/**
 * Lightweight form state & validation hook powered by Zod.
 * Validates touched fields on blur and all fields on submit.
 */
export function useZodForm<T extends Record<string, unknown>>({
  schema,
  initialValues,
  onSubmit,
}: UseZodFormOptions<T>) {
  const [values, setValues] = useState<T>(initialValues);
  const [baseline, setBaseline] = useState<T>(initialValues);
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({});
  const [errors, setErrors] = useState<FieldErrors<T>>({});

  const dirty = useMemo(() => {
    const keys = new Set([...Object.keys(values), ...Object.keys(baseline)]);
    for (const key of keys) {
      if (values[key] !== baseline[key]) return true;
    }
    return false;
  }, [values, baseline]);

  const validateAll = useCallback(
    (nextValues: T): { success: true; data: T } | { success: false; fieldErrors: FieldErrors<T> } => {
      const result = schema.safeParse(nextValues);
      if (result.success) {
        return { success: true, data: result.data as T };
      }

      const fieldErrors: FieldErrors<T> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof T | undefined;
        if (key && !fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return { success: false, fieldErrors };
    },
    [schema]
  );

  const setValue = useCallback(
    <K extends keyof T>(field: K, value: T[K]) => {
      setValues((prev) => {
        const next = { ...prev, [field]: value };
        if (touched[field]) {
          const check = validateAll(next);
          setErrors((prevErr) => ({
            ...prevErr,
            [field]: check.success ? undefined : check.fieldErrors[field],
          }));
        }
        return next;
      });
    },
    [touched, validateAll]
  );

  const handleBlur = useCallback(
    (field: keyof T) => {
      setTouched((prev) => ({ ...prev, [field]: true }));
      const check = validateAll(values);
      setErrors((prev) => ({
        ...prev,
        [field]: check.success ? undefined : check.fieldErrors[field],
      }));
    },
    [validateAll, values]
  );

  const setFieldError = useCallback((field: keyof T, message?: string) => {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }, []);

  const reset = useCallback((nextValues: T) => {
    setValues(nextValues);
    setBaseline(nextValues);
    setTouched({});
    setErrors({});
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const allTouched: Partial<Record<keyof T, boolean>> = {};
      for (const key of Object.keys(values) as Array<keyof T>) {
        allTouched[key] = true;
      }
      setTouched(allTouched);

      const check = validateAll(values);
      if (!check.success) {
        setErrors(check.fieldErrors);
        return;
      }

      setErrors({});
      await onSubmit(check.data);
    },
    [onSubmit, validateAll, values]
  );

  return {
    values,
    touched,
    errors,
    dirty,
    setValue,
    handleBlur,
    setFieldError,
    handleSubmit,
    reset,
  };
}
