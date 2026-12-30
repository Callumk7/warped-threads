/** Neutral monochrome tokens used by the workspace and primitives. Keep in sync with `src/styles.css`. */
export const colorTokens = {
  surface: "#ffffff",
  surfaceMuted: "#f3f3f3",
  surfaceHover: "#e8e8e8",
  surfaceSelected: "#dcdcdc",
  surfacePressed: "#cfcfcf",
  text: "#111111",
  textMuted: "#3d3d3d",
  textInverse: "#ffffff",
  primaryHover: "#2a2a2a",
  border: "#767676",
  borderStrong: "#111111",
  focus: "#111111",
} as const;

export const densityTokens = {
  compact: {
    rowY: "0.25rem",
    rowX: "0.5rem",
    stack: "0.375rem",
    fontSize: "0.8125rem",
    lineHeight: "1.3",
    avatar: "1.25rem",
    control: "1.75rem",
  },
  spacious: {
    rowY: "0.75rem",
    rowX: "1rem",
    stack: "0.875rem",
    fontSize: "0.9375rem",
    lineHeight: "1.5",
    avatar: "2rem",
    control: "2.5rem",
  },
} as const;

export type Density = keyof typeof densityTokens;
