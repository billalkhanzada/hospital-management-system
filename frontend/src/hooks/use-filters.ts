import { useState } from "react";

// Keeps list filters and the page number. Changing a filter returns to page 1.
export const useFilters = <T extends object>(initial: T) => {
  const [state, setState] = useState({ ...initial, page: 1 });
  const setFilter = (change: Partial<T>): void => setState((current) => ({ ...current, ...change, page: 1 }));
  const setPage = (page: number): void => setState((current) => ({ ...current, page }));
  return { filters: state, setFilter, setPage };
};
