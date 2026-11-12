// client/src/hooks/useDebounce.js
import { useEffect, useState } from 'react';

// Returns the value only after it has stopped changing for `delay` ms.
// Used for live search, so we don't call the API on every keystroke.
export default function useDebounce(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}