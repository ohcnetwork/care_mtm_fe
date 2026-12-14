import federation from "@originjs/vite-plugin-federation";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    federation({
      name: "care_mtm",
      filename: "remoteEntry.js",
      // `./manifest` is the only thing the host imports.
      exposes: { "./manifest": "./src/manifest.tsx" },
      // Use the host's copies so the plugin shares its React tree, query
      // cache, router and translations. The ranges are wide on purpose: a
      // narrower range than the host's version makes federation fall back to
      // a private copy, which has no host context.
      shared: {
        react: { requiredVersion: "^19.0.0" },
        "react-dom": { requiredVersion: "^19.0.0" },
        "react-i18next": { requiredVersion: ">=15.0.0" },
        "@tanstack/react-query": { requiredVersion: "^5.0.0" },
        "@tanstack/react-router": { requiredVersion: "^1.0.0" },
        // Toasts go through the host's sonner, so they show in Care's Toaster.
        sonner: { requiredVersion: "^2.0.0" },
      },
    }),
    tailwindcss(),
    react(),
  ],
  build: {
    target: "esnext",
    minify: true,
    cssCodeSplit: false,
    // No preload hints: Vite would point them at the page's origin (Care FE),
    // not at this plugin's, and each would be a 404.
    modulePreload: false,
    rollupOptions: {
      external: [],
      input: { main: "./index.html" },
      output: { format: "esm" },
    },
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // These CommonJS shims require a private React that has no renderer in
      // the host. Point them at ESM versions that use the shared React.
      {
        find: /^use-sync-external-store\/shim$/,
        replacement: path.resolve(
          __dirname,
          "./src/lib/shims/use-sync-external-store-shim.ts",
        ),
      },
      {
        find: /^use-sync-external-store\/shim\/with-selector$/,
        replacement: path.resolve(
          __dirname,
          "./src/lib/shims/use-sync-external-store-with-selector.ts",
        ),
      },
    ],
  },
  preview: {
    // The scaffold saves this workspace's port as PLUGIN_PORT. strictPort
    // makes a busy port fail instead of serving from a different one.
    port: Number(process.env.PLUGIN_PORT ?? 4173),
    host: "127.0.0.1",
    strictPort: true,
    cors: true,
    allowedHosts: true,
  },
});
