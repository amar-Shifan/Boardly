import { useEffect, useState } from 'react';

/** `value`, but only after it has stopped changing for `delayMs` (e.g. while someone types). */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    // Each new value cancels the pending timer and starts a new one.
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
