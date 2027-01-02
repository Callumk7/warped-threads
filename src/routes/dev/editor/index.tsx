import { createFileRoute, notFound } from "@tanstack/react-router";
import { EditorPrototype } from "#/features/dev/editor/prototype";
import css from "#/features/dev/editor/editor.css?url";

export const Route = createFileRoute("/dev/editor/")({
  // Tiptap needs a DOM, but the server still runs `beforeLoad` to return the 404.
  ssr: "data-only",
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({
    meta: [{ title: "Rich text editor prototype" }],
    links: [{ rel: "stylesheet", href: css }],
  }),
  component: EditorPrototype,
});
