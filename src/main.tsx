import { createRoot } from "react-dom/client";

/**
 * Placeholder for `vite preview`. This is NOT the federation entrypoint: Care
 * FE imports `./manifest` from remoteEntry.js. The pages need the host's
 * router, query client and sign-in, so they do not run on their own.
 */
createRoot(document.getElementById("root")!).render(
  <p style={{ fontFamily: "sans-serif", padding: 24 }}>
    Care MTM is a Care FE plugin. Enable it in Care FE with REACT_ENABLED_APPS
    and open /mtm there.
  </p>,
);
