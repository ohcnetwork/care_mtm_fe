import { type ComponentType, lazy } from "react";

import { PLUGIN_SLUG } from "@/config";

const RELOADED_KEY = `${PLUGIN_SLUG}:reloaded-for-new-build`;

/**
 * A page loaded when first opened. A tab opened before the plugin was
 * redeployed still asks for the old build's files, which are gone, so the
 * page would stay blank: reload once to fetch the new build instead. A
 * second failure is an error for Care's error page.
 */
export function lazyPage<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
) {
  return lazy(() =>
    load().then(
      (module) => {
        sessionStorage.removeItem(RELOADED_KEY);
        return module;
      },
      (error: unknown) => {
        if (sessionStorage.getItem(RELOADED_KEY)) throw error;
        sessionStorage.setItem(RELOADED_KEY, "1");
        window.location.reload();
        // Never settles: the page is reloading.
        return new Promise<never>(() => {});
      },
    ),
  );
}
