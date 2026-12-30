// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import type { JSONContent } from "@tiptap/core";
import { generateUniqueIds } from "@tiptap/extension-unique-id";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { blockIdAt, findBlock, moveBlock, savedPageSchema } from "#/routes/dev/editor/-blocks";
import { pageExtensions } from "#/routes/dev/editor/-extensions";
import { samplePage } from "#/routes/dev/editor/-fixture";

const extensions = pageExtensions();
let editor: Editor;

function open(content: JSONContent) {
  editor = new Editor({ element: document.createElement("div"), extensions, content });
  return editor;
}

function selectText(text: string, offset = 0) {
  let position: number | undefined;
  editor.state.doc.descendants((node, pos) => {
    if (position === undefined && node.text?.includes(text)) {
      position = pos + node.text.indexOf(text) + offset;
    }
  });
  if (position === undefined) throw new Error(`No text matching "${text}"`);
  editor.commands.setTextSelection(position);
  return blockIdAt(editor.state.selection.$from)!;
}

const textOf = (id: string) => findBlock(editor.state.doc, id)?.textContent;
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const page = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const identified = generateUniqueIds(samplePage, extensions);

afterEach(() => editor.destroy());

describe("block identity", () => {
  it.each(["Sessions expire", "Check the expiry"])(
    "keeps a comment on its block after a reorder and a JSON reload (%s)",
    (text) => {
      open(identified);
      const id = selectText(text);
      const original = textOf(id);
      const order = editor.getText();
      expect(editor.commands.command(moveBlock(1))).toBe(true);
      expect(editor.getText()).not.toBe(order);
      expect(blockIdAt(editor.state.selection.$from)).toBe(id);

      const saved = JSON.stringify({
        doc: editor.getJSON(),
        comment: { anchor: { type: "block", id }, text: "Check this" },
      });
      editor.destroy();
      const loaded = savedPageSchema.parse(JSON.parse(saved));
      open(loaded.doc);
      expect(textOf(loaded.comment!.anchor.id)).toBe(original);
    },
  );

  it("does not move a block past the start of its list", () => {
    open(identified);
    selectText("Check the expiry");
    expect(editor.can().command(moveBlock(-1))).toBe(false);
  });

  it("keeps the ID when a paragraph becomes a heading or list item", () => {
    open(identified);
    const id = selectText("Sessions expire");
    editor.commands.toggleHeading({ level: 3 });
    expect(blockIdAt(editor.state.selection.$from)).toBe(id);
    editor.commands.setParagraph();
    editor.commands.toggleBulletList();
    expect(blockIdAt(editor.state.selection.$from)).toBe(id);
  });

  it("leaves the ID on the first half of a split and loses the second block's on a join", () => {
    open(identified);
    const id = selectText("Sessions expire", 8);
    editor.commands.splitBlock();
    expect(textOf(id)).toBe("Sessions");
    const secondHalf = blockIdAt(editor.state.selection.$from)!;
    expect(secondHalf).not.toBe(id);
    editor.commands.joinBackward();
    expect(textOf(id)).toMatch(/^Sessions expire/);
    expect(textOf(secondHalf)).toBeUndefined();
  });
});

describe("known limitations", () => {
  it("does not assign IDs in an editor without a DOM", () => {
    editor = new Editor({ element: null, extensions, content: samplePage });
    selectText("Sessions expire");
    editor.commands.splitBlock();
    expect(blockIdAt(editor.state.selection.$from)).toBeNull();
  });

  it("replaces every block ID when a page is set from its own Markdown", () => {
    open(identified);
    const id = selectText("Sessions expire");
    editor.commands.setContent(editor.getMarkdown(), { contentType: "markdown" });
    expect(textOf(id)).toBeUndefined();
    expect(selectText("Sessions expire")).toBeTruthy();
  });

  // Fails when a Tiptap upgrade changes what Markdown keeps, so the write-up can be updated.
  const mention = (label: string): JSONContent => ({
    type: "mention",
    attrs: { refType: "task", id: "auth-fix", label },
  });
  const list = (text: string): JSONContent => ({
    type: "bulletList",
    content: [{ type: "listItem", content: [paragraph({ type: "text", text })] }],
  });
  const table = (type: string, attrs: object, ...content: JSONContent[]): JSONContent => ({
    type: "table",
    content: [{ type: "tableRow", content: [{ type, attrs, content }] }],
  });
  const plain = (text: string) => paragraph({ type: "text", text });
  it.each<[string, JSONContent[], JSONContent[]]>([
    [
      "the type of a mentioned resource",
      [paragraph(mention("Fix"))],
      [paragraph({ type: "mention", attrs: { refType: null, id: "auth-fix", label: "Fix" } })],
    ],
    [
      "part of a mention label containing brackets",
      [paragraph(mention("Fix [login]"))],
      [
        paragraph(
          { type: "mention", attrs: { refType: null, id: "auth-fix", label: null } },
          { type: "text", text: '"]' },
        ),
      ],
    ],
    [
      "that text only looks like a heading",
      [plain("# literal")],
      [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "literal" }] }],
    ],
    [
      "the gap between adjacent lists",
      [list("a"), list("b")],
      [{ type: "bulletList", content: [...list("a").content!, ...list("b").content!] }],
    ],
    [
      "lists inside table cells",
      [table("tableHeader", {}, list("a"))],
      [table("tableHeader", {}, plain("- a"))],
    ],
    [
      "table column widths",
      [table("tableHeader", { colwidth: [120] }, plain("a"))],
      [table("tableHeader", {}, plain("a"))],
    ],
    [
      "the end of a code block containing a fence, and what follows it",
      [{ type: "codeBlock", content: [{ type: "text", text: "a\n```\nb" }] }, plain("after")],
      [
        { type: "codeBlock", content: [{ type: "text", text: "a" }] },
        plain("b"),
        { type: "codeBlock", content: [{ type: "text", text: "\nafter" }] },
      ],
    ],
  ])("Markdown loses %s", (_, before, after) => {
    open(page(...before));
    const roundTripped = editor.markdown!.parse(editor.getMarkdown());
    const normalise = (content: JSONContent) => editor.schema.nodeFromJSON(content).toJSON();
    expect(normalise(roundTripped)).toEqual(normalise(page(...after)));
  });
});
