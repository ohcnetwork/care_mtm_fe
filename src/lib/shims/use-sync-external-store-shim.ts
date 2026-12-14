/**
 * Stands in for `use-sync-external-store/shim`. That package is CommonJS and
 * requires its own React, which has no renderer inside the host app. React 19
 * has the hook built in, and this import resolves to the host's shared React.
 *
 * Import, then export: the federation plugin rewrites `import` statements to
 * the shared React but leaves `export ... from` pointing at a private copy.
 */
import { useSyncExternalStore } from "react";

export { useSyncExternalStore };
