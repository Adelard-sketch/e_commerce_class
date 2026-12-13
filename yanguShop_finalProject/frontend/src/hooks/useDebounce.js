import { useEffect, useState } from 'react';

/* Delays a fast-changing value (e.g. a search box) so the API is not called on every keystroke. */
export default function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
