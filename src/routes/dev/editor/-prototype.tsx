import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { useState } from "react";
import { blockRefSchema } from "#/domain/resource-ref";
import { blockIdAt, findBlock, moveBlock, savedPageSchema } from "./-blocks";
import type { SavedPage } from "./-blocks";
import { composerExtensions, pageExtensions } from "./-extensions";
import { samplePage } from "./-fixture";
import { mentionPopup } from "./-mention-popup";

const storageKey = "eng-103:page";

function loadPage(): SavedPage | null {
  const saved = localStorage.getItem(storageKey);
  return saved ? savedPageSchema.parse(JSON.parse(saved)) : null;
}

export function EditorPrototype() {
  return (
    <main className="ep">
      <h1>Rich text editor · ENG-103 prototype</h1>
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
    editorProps: { attributes: { "aria-label": "Page", class: "ep-content" } },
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
      <h2 id="ep-page">Page</h2>
      <div className="ep-toolbar">
        <button
          disabled={!view.blockId}
          onClick={() =>
            setComment({
              anchor: blockRefSchema.parse({ type: "block", id: view.blockId }),
              text: "Is this still right?",
            })
          }
        >
          Comment on block
        </button>
        <button
          disabled={!view.canMoveUp}
          onClick={() => editor.chain().focus().command(moveBlock(-1)).run()}
        >
          Move up
        </button>
        <button
          disabled={!view.canMoveDown}
          onClick={() => editor.chain().focus().command(moveBlock(1)).run()}
        >
          Move down
        </button>
        <button onClick={() => editor.chain().focus().insertTable().run()}>Insert table</button>
        <button onClick={save}>Save JSON</button>
        <button
          onClick={() => editor.commands.setContent(view.markdown, { contentType: "markdown" })}
        >
          Replace with own Markdown
        </button>
        <button onClick={reset}>Reset</button>
      </div>
      {comment && (
        <>
          <style>{`.ep-content [data-blockid="${CSS.escape(comment.anchor.id)}"] { background: #ffeeba }`}</style>
          <aside aria-label="Sample comment" className="ep-comment">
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
        <pre data-testid="markdown">{view.markdown}</pre>
      </details>
      <details>
        <summary>Saved JSON</summary>
        <pre data-testid="saved">{saved ? JSON.stringify(saved, null, 2) : "Nothing saved"}</pre>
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
      attributes: { "aria-label": "Message", class: "ep-content ep-composer" },
    },
  });

  return (
    <section aria-labelledby="ep-composer">
      <h2 id="ep-composer">Message composer</h2>
      <p>
        Enter sends. Shift+Enter adds a line. In a list or code block, use Ctrl/Cmd+Enter to send.
      </p>
      <ol aria-label="Sent messages">
        {messages.map(({ content, text }, index) => (
          <li key={index}>
            <p className="ep-message">{text}</p>
            <details>
              <summary>JSON</summary>
              <pre>{JSON.stringify(content, null, 2)}</pre>
            </details>
          </li>
        ))}
      </ol>
      <EditorContent editor={editor} />
    </section>
  );
}
