import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vite-plus/test";

import { contrastRatio } from "../contrast";
import { colorTokens } from "../tokens";

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../styles.css"), "utf8");

it("keeps CSS colour tokens aligned with the TypeScript token list", () => {
  expect(css).toContain(`--color-surface: ${colorTokens.surface}`);
  expect(css).toContain(`--color-surface-muted: ${colorTokens.surfaceMuted}`);
  expect(css).toContain(`--color-surface-hover: ${colorTokens.surfaceHover}`);
  expect(css).toContain(`--color-surface-selected: ${colorTokens.surfaceSelected}`);
  expect(css).toContain(`--color-surface-pressed: ${colorTokens.surfacePressed}`);
  expect(css).toContain(`--color-text: ${colorTokens.text}`);
  expect(css).toContain(`--color-text-muted: ${colorTokens.textMuted}`);
  expect(css).toContain(`--color-text-inverse: ${colorTokens.textInverse}`);
  expect(css).toContain(`--color-primary-hover: ${colorTokens.primaryHover}`);
  expect(css).toContain(`--color-border: ${colorTokens.border}`);
  expect(css).toContain(`--color-border-strong: ${colorTokens.borderStrong}`);
});

it.each([
  ["body text on surface", colorTokens.text, colorTokens.surface, 4.5],
  ["muted text on surface", colorTokens.textMuted, colorTokens.surface, 4.5],
  ["muted text on muted surface", colorTokens.textMuted, colorTokens.surfaceMuted, 4.5],
  ["muted text on hover", colorTokens.textMuted, colorTokens.surfaceHover, 4.5],
  ["muted text on selected", colorTokens.textMuted, colorTokens.surfaceSelected, 4.5],
  ["body text on pressed", colorTokens.text, colorTokens.surfacePressed, 4.5],
  ["inverse text on primary", colorTokens.textInverse, colorTokens.text, 4.5],
  ["inverse text on hovered primary", colorTokens.textInverse, colorTokens.primaryHover, 4.5],
  ["border against surface", colorTokens.border, colorTokens.surface, 3],
  ["focus against surface", colorTokens.focus, colorTokens.surface, 3],
])("%s meets WCAG contrast", (_, foreground, background, minimum) => {
  expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(minimum);
});
