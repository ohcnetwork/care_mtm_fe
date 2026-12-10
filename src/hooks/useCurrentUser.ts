import { createContext, useContext } from "react";

import type { CurrentUser } from "@/types";

const NoHost = createContext<{ user?: CurrentUser } | null>(null);

/**
 * The signed-in staff user, read from the host's auth context. React is
 * shared with Care FE, so its provider is above every plugin page.
 */
export function useCurrentUser(): CurrentUser | undefined {
  const context = useContext(
    (window.AuthUserContext as typeof NoHost | undefined) ?? NoHost,
  );
  return context?.user;
}
