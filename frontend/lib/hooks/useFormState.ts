'use client';

import { useCallback, useState } from 'react';

/** Flat form state with a typed per-field setter. Pass a function to compute the initial values once. */
export function useFormState<T extends object>(initial: T | (() => T)) {
  const [values, setValues] = useState<T>(initial);

  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  }, []);

  return { values, set, setValues };
}
