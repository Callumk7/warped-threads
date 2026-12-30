# Density preview

ENG-105 adds monochrome UI primitives and an isolated comparison of compact and spacious layouts. Open [`/preview`](/preview) while the app is running.

The preview reuses the same conversation and linked task in both densities. It is not a second workspace shell. Workspace layout, history and resource navigation belong to ENG-108; this work owns the primitives, tokens and sample content those surfaces can share.

## Tokens

Surfaces, text, borders, spacing and type are greyscale only. Interaction states use fill, weight, a selected bar and a focus outline rather than colour. Human avatars are circular; agent avatars are square, so kind is visible without colour.

## Trade-offs

- **Compact** shows more of a thread at once and suits scanning agent updates. Hit targets shrink, and long channel or actor names truncate sooner.
- **Spacious** wraps long names, gives message text a more readable line length, and makes focus easier to track. Fewer messages fit in the same viewport.
- **Shared states.** Hover, selected, pressed and keyboard focus stay distinct in both densities. Task status is written in words.
- **No final default yet.** Density is a container setting (`data-density`). The workspace at `/` uses spacious for the conversation and compact for the sidebar. There is no theme switcher and no component-library commitment.

Contrast checks for the token pairs live in `src/components/__tests__/contrast.test.ts`.
