import { defaultExclude, defineConfig, lazyPlugins } from "vite-plus";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

const config = defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: { ignorePatterns: ["src/routeTree.gen.ts"] },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  // Playwright runs the browser specs in e2e/, and its reports would reload a dev server it tests.
  test: { exclude: [...defaultExclude, "e2e/**"] },
  server: { watch: { ignored: ["**/test-results/**", "**/playwright-report/**"] } },
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(() =>
    // Node tests don't start the Cloudflare SSR worker or devtools server.
    process.env.VITEST
      ? [viteReact()]
      : [
          devtools(),
          cloudflare({ viteEnvironment: { name: "ssr" } }),
          tailwindcss(),
          tanstackStart(),
          viteReact(),
        ],
  ),
});

export default config;
