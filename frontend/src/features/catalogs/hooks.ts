import { useQuery } from "@tanstack/react-query";
import { KEYS } from "@/constants/query-keys";
import { fetchCatalog, type CatalogItems, type CatalogKind } from "./service";

// Loads one clinic list, such as medicines or lab tests.
export const useCatalog = <K extends CatalogKind>(kind: K, enabled = true) => useQuery({ queryKey: [KEYS.catalogs, kind], queryFn: () => fetchCatalog(kind), enabled, placeholderData: undefined });

// Returns the items that can still be chosen.
export const useActiveItems = <K extends CatalogKind>(kind: K, enabled = true): CatalogItems[K][] => {
  const { data } = useCatalog(kind, enabled);
  return ((data ?? []) as CatalogItems[K][]).filter((item) => !("isActive" in item) || item.isActive);
};
