# ENG-103 · Rich text editor and block reference prototype

**Recommendation:** use Tiptap for the first real page editor and message composer. Store its JSON as the source of truth, and give each text block an ID that is saved with the content. Treat Markdown as a lossy export. No core requirement failed, so no other editor was compared.

This is a development-only spike on Tiptap 3.35.3. Tiptap is a dev dependency and nothing outside `src/routes/dev/editor/` uses it. Adopting an editor is a separate decision.

## Try it

Run `vp run dev` and open `http://localhost:3000/dev/editor` (use the port printed by Vite). The route returns 404 in production.

1. **Block identity.** Click "Sessions expire…" and choose **Comment on block**. Use **Move down** twice, then **Save JSON**, and refresh the browser. The comment and highlight are still on the same paragraph. Repeat with the nested item "Check the expiry", which moves within its list.
2. **Page editing.** On a new line, type `### `, `- `, `1. `, `[ ] `, `> `, ` ```ts ` or `**bold**`. Tab and Shift+Tab nest list items. Choose **Insert table**; Tab moves between cells and adds a row after the last one. Type `@spec` and press Enter to mention a resource.
3. **Lost comment.** With a comment in place, choose **Replace with own Markdown**. The page looks the same, but the comment is orphaned. **Reset** restores the sample.
4. **Wrong target.** Comment on a paragraph, triple-click it, cut it and paste it on a new line. The comment stays on the empty paragraph left behind.
5. **Composer.** Enter sends, unless the mention list is open or the cursor is in a list or code block. Shift+Enter adds a line and Ctrl/Cmd+Enter always sends.

## Block identity

The comment stores only `{ type: "block", id }`, using the existing domain schema. Tiptap's MIT-licensed UniqueID extension writes the IDs into the page JSON.

Only blocks that directly hold text (paragraphs, headings, code) get an ID. When a paragraph is wrapped in a list, the paragraph keeps its ID and the list item is a new node, so an ID on the list item would not survive the change. The cost is that a comment can't target a whole list or table yet.

| Action                                  | What happens to a comment on the block                       |
| --------------------------------------- | ------------------------------------------------------------ |
| Move with the buttons, save and refresh | Stays on the block                                           |
| Change to a heading, code block or list | Stays on the block                                           |
| Split                                   | Stays on the first half; at the very start, follows the text |
| Join with the block before it           | Orphaned, because the earlier block's ID wins                |
| Delete, then undo                       | Orphaned, then restored                                      |
| Copy and paste                          | Stays on the original; the copy gets a new ID                |
| Cut and paste                           | **Stays on the empty block left behind**, not the moved text |
| Replace the page from Markdown          | **Orphaned**, because every block gets a new ID              |

Limits of UniqueID to plan for:

- It always removes IDs from pasted content, so cut and paste can't act as a move.
- It checks for duplicates only around an edit. Duplicate IDs already in loaded JSON stay, and it can't see other pages. Block references omit the page, so IDs must be unique across the workspace.
- It does nothing in an editor created without a DOM, such as on a server. Call `generateUniqueIds` there. That fills in missing IDs but does not repair duplicates.
- Opening content without IDs assigns new ones each time until it is saved. Assign them when the page is created.

## What Markdown loses

Checked by exporting with `@tiptap/markdown` and parsing the result. Headings, inline marks, nested lists, checklists, quotes, line breaks and simple tables came back the same.

| Content                                        | After the round trip                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| Any block                                      | Its ID is gone                                                        |
| Resource mention                               | Keeps its ID and label, loses its type, so it isn't a valid reference |
| Mention label containing `"` or `]`            | Label is cut short or dropped; the rest can become text               |
| Code containing a ` ``` ` line                 | Block ends early and later content is swallowed into code             |
| Text starting with `# `, `- ` or `1. `         | Becomes a heading or list                                             |
| Two lists next to each other                   | Merge into one                                                        |
| Table cell with a list or several paragraphs   | Flattened to one paragraph with line breaks                           |
| Table column widths, merged cells, row headers | Removed                                                               |
| Table without a header row                     | Gains an empty header row                                             |

Some of these are gaps in Tiptap's serializer that we could fix, such as mention types and code fences. Block IDs and table layout have no standard Markdown form.

## Recommendation

1. **Editor:** Tiptap, with one set of extensions for pages and a smaller one for messages. Both share the mention extension.
2. **Storage:** Tiptap JSON, validated against the editor schema when loaded. The prototype checks only the outer shape. Keep comment anchors outside the document.
3. **Moves:** offer an explicit move command. Before release, handle cut and paste so a comment never points at an empty leftover block.
4. **Orphans:** keep the comment and show that its block is gone. Save the quoted text with the anchor so the comment still makes sense.
5. **Agent edits:** let agents read Markdown, but write through operations that name a block ID, such as replace, insert after or move. Don't accept a whole page back as Markdown.
6. **Messages:** `message.text` is plain text today. Tiptap's plain-text output adds blank lines around list items and drops their markers, so decide on a message format before using the composer.

## Checks and gaps

- `src/routes/dev/editor/__tests__/editor.test.ts` covers reordering, reloading, splits, joins, type changes and most of the Markdown losses. The loss tests fail if a Tiptap upgrade changes the behavior. The merged-cell, row-header, headerless-table and quoted-label results come from a one-off script.
- Typing, shortcuts, mentions, tables, clipboard, undo, refresh and the composer were checked in headless Chromium 158. Other browsers, touch, input methods for languages such as Japanese, and screen readers were not.
- Dragging was **not** verified: the automated drag never started. UniqueID's source keeps IDs for a drag within one editor.
- Typing `1. ` in an existing bullet item does not start a numbered list inside it. Mixed nesting works in the JSON.
- The editor chunk is 646 kB (200 kB gzipped) and loads only on this route. It also adds 1.39 MB (345 kB gzipped) to the Worker bundle, even though the server never renders the editor. Load it only in the browser if it is adopted.
- A mention stores its label when inserted, so it goes stale if the resource is renamed.

## Open questions

- Should a split or join move comments, or ask the user? The current result is a side effect of which ID survives.
- How should a block moved to another page keep its ID while a copy gets a new one? Paste alone can't tell them apart.
- Do whole tables and lists need to be linkable?
- Does block identity hold when a person and an agent edit at the same time? Real-time collaboration was not tested.
