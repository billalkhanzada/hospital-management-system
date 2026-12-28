import { useEffect, useState } from "react";

// Returns the value after typing pauses, which avoids a request per key.
export const useDebounced = <T>(value: T, delay = 300): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
};
