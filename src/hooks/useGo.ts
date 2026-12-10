import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

/** Client-side navigation through the host's router. */
export function useGo() {
  const navigate = useNavigate();
  return useCallback(
    (to: string, options?: { replace?: boolean }) => {
      void navigate({ to, replace: options?.replace });
    },
    [navigate],
  );
}
