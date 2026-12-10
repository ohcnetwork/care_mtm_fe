import type { PropsWithChildren } from "react";

import "@/style/index.css";

/**
 * Scopes the plugin's Tailwind so it cannot leak into the host. Every root
 * this plugin renders (each route and the organization tab) is wrapped in it.
 * `display: contents` keeps the wrapper out of the host's layout flow.
 */
export default function Page({ children }: PropsWithChildren) {
  return (
    <div className="care-mtm-container" style={{ display: "contents" }}>
      {children}
    </div>
  );
}
