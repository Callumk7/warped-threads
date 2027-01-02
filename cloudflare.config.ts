import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "warped-threads",
    compatibilityDate: "2025-09-02",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "@tanstack/react-start/server-entry",
    // The dev server fills this from .env. A declared secret is required, so declaring it for
    // production too would block deploys until one is set. See docs/local-database.md.
    env: mode === "development" ? { DATABASE_URL: bindings.secret() } : {},
  },
}));
