import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback } from "react";

type Params = Record<string, string>;

/**
 * A list's filters, page and search in the URL's query string, as Care FE's
 * useFilters keeps them: a reload, back and forward, or a shared link opens
 * the same view. Values are strings; an empty one removes its key.
 */
export function useUrlParams() {
  const params = useSearch({ strict: false }) as Params;
  const navigate = useNavigate();

  const setParams = useCallback(
    (
      changes: Record<string, string | number | undefined>,
      { replace = false }: { replace?: boolean } = {},
    ) => {
      void navigate({
        to: ".",
        replace,
        search: ((previous: Params) => {
          const next: Params = { ...previous };
          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === "") delete next[key];
            else next[key] = String(value);
          }
          return next;
        }) as never,
      });
    },
    [navigate],
  );

  return { params, setParams };
}

/** A page number from the URL: a whole number of at least 1. */
export function readPage(value: string | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}
