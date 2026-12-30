import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { useState } from "react";
import { Button } from "#/components/button";
import { blockRefSchema } from "#/domain/resource-ref";
import { blockIdAt, findBlock, moveBlock, savedPageSchema } from "./-blocks";
import type { SavedPage } from "./-blocks";
import { composerExtensions, pageExtensions } from "./-extensions";
import { samplePage } from "./-fixture";
import { mentionPopup } from "./-mention-popup";

const storageKey = "eng-103:page";

const headingClass = "mb-2 text-xl/normal font-[650]";
const preClass = "max-h-80 overflow-auto bg-surface-muted p-2";
// `ep-content` styles what Tiptap generates inside. See `-editor.css`.
const contentClass = "ep-content border border-border p-3";

function loadPage(): SavedPage | null {
  const saved = localStorage.getItem(storageKey);
  return saved ? savedPageSchema.parse(JSON.parse(saved)) : null;
}

export function EditorPrototype() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 text-[0.9375rem]/normal">
      <h1 className={headingClass}>Rich text editor · ENG-103 prototype</h1>
      <PageEditor />
      <Composer />
    </main>
  );
}

function PageEditor() {
  const [saved, setSaved] = useState(loadPage);
  const [comment, setComment] = useState(saved?.comment ?? null);
  const [extensions] = useState(() => pageExtensions(mentionPopup));
  const editor = useEditor({
    extensions,
    content: saved?.doc ?? samplePage,
    editorProps: { attributes: { "aria-label": "Page", class: `${contentClass} min-h-48` } },
  });
  const view = useEditorState({
    editor,
    selector: ({ editor }) => ({
      blockId: blockIdAt(editor.state.selection.$from),
      canMoveUp: editor.can().command(moveBlock(-1)),
      canMoveDown: editor.can().command(moveBlock(1)),
      target: comment && findBlock(editor.state.doc, comment.anchor.id),
      markdown: editor.getMarkdown(),
    }),
  });

  const save = () => {
    const page = savedPageSchema.parse({ doc: editor.getJSON(), comment });
    localStorage.setItem(storageKey, JSON.stringify(page));
    setSaved(page);
  };
  const reset = () => {
    localStorage.removeItem(storageKey);
    setSaved(null);
    setComment(null);
    editor.commands.setContent(samplePage);
  };

  return (
    <section aria-labelledby="ep-page">
      <h2 id="ep-page" className={headingClass}>
        Page
      </h2>
      <div className="mb-3 flex flex-wrap gap-2 text-ui">
        <Button
          disabled={!view.blockId}
          onClick={() =>
            setComment({
              anchor: blockRefSchema.parse({ type: "block", id: view.blockId }),
              text: "Is this still right?",
            })
          }
        >
          Comment on block
        </Button>
        <Button
          disabled={!view.canMoveUp}
          onClick={() => editor.chain().focus().command(moveBlock(-1)).run()}
        >
          Move up
        </Button>
        <Button
          disabled={!view.canMoveDown}
          onClick={() => editor.chain().focus().command(moveBlock(1)).run()}
        >
          Move down
        </Button>
        <Button onClick={() => editor.chain().focus().insertTable().run()}>Insert table</Button>
        <Button onClick={save}>Save JSON</Button>
        <Button
          onClick={() => editor.commands.setContent(view.markdown, { contentType: "markdown" })}
        >
          Replace with own Markdown
        </Button>
        <Button onClick={reset}>Reset</Button>
      </div>
      {comment && (
        <>
          <style>{`.ep-content [data-blockid="${CSS.escape(comment.anchor.id)}"] { background: #ffeeba }`}</style>
          <aside
            aria-label="Sample comment"
            className="mb-3 border border-border px-3 py-2 wrap-anywhere"
          >
            <p>{comment.text}</p>
            <p>
              {view.target
                ? `On ${view.target.type.name}: “${view.target.textContent}”`
                : "Orphaned: the block is no longer in this page."}
            </p>
            <code>{JSON.stringify(comment.anchor)}</code>
          </aside>
        </>
      )}
      <EditorContent editor={editor} />
      <details>
        <summary>Markdown now</summary>
        <pre data-testid="markdown" className={preClass}>
          {view.markdown}
        </pre>
      </details>
      <details>
        <summary>Saved JSON</summary>
        <pre data-testid="saved" className={preClass}>
          {saved ? JSON.stringify(saved, null, 2) : "Nothing saved"}
        </pre>
      </details>
    </section>
  );
}

function Composer() {
  const [messages, setMessages] = useState<{ content: JSONContent; text: string }[]>([]);
  const [extensions] = useState(() =>
    composerExtensions(mentionPopup, (content, text) =>
      setMessages((sent) => [...sent, { content, text }]),
    ),
  );
  const editor = useEditor({
    extensions,
    editorProps: {
      attributes: { "aria-label": "Message", class: `${contentClass} min-h-12` },
    },
  });

  return (
    <section aria-labelledby="ep-composer">
      <h2 id="ep-composer" className={headingClass}>
        Message composer
      </h2>
      <p>
        Enter sends. Shift+Enter adds a line. In a list or code block, use Ctrl/Cmd+Enter to send.
      </p>
      <ol aria-label="Sent messages">
        {messages.map(({ content, text }, index) => (
          <li key={index}>
            <p className="whitespace-pre-wrap">{text}</p>
            <details>
              <summary>JSON</summary>
              <pre className={preClass}>{JSON.stringify(content, null, 2)}</pre>
            </details>
          </li>
        ))}
      </ol>
      <EditorContent editor={editor} />
    </section>
  );
}
