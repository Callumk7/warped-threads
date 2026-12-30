import type { Command } from "@tiptap/core";
import type { Node, ResolvedPos } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { z } from "zod";
import { blockRefSchema } from "#/domain/resource-ref";

/** The anchor lives beside the document, not in it, so it must outlive any edit to the content. */
export const savedPageSchema = z.object({
  doc: z.looseObject({ type: z.literal("doc") }),
  comment: z.object({ anchor: blockRefSchema, text: z.string() }).nullable(),
});

export type SavedPage = z.infer<typeof savedPageSchema>;

/** The ID of the text block holding the cursor. */
export function blockIdAt($pos: ResolvedPos): string | null {
  return $pos.parent.attrs.blockId ?? null;
}

export function findBlock(doc: Node, blockId: string): Node | null {
  let found: Node | null = null;
  doc.descendants((node) => {
    if (node.attrs.blockId === blockId) found = node;
    return !found;
  });
  return found;
}

/** Swaps the list item or top-level block at the cursor with its previous or next sibling. */
export function moveBlock(direction: -1 | 1): Command {
  return ({ state, tr, dispatch }) => {
    const { $from } = state.selection;
    if ($from.depth === 0) return false;
    let depth = $from.depth;
    while (depth > 1 && !["listItem", "taskItem"].includes($from.node(depth).type.name)) depth--;

    const siblings = $from.node(depth - 1);
    const block = $from.node(depth);
    const sibling = siblings.maybeChild($from.index(depth - 1) + direction);
    if (!sibling) return false;

    if (dispatch) {
      const before = $from.before(depth);
      const start = direction < 0 ? before - sibling.nodeSize : before;
      const movedTo = direction < 0 ? start : start + sibling.nodeSize;
      tr.replaceWith(
        start,
        start + block.nodeSize + sibling.nodeSize,
        direction < 0 ? [block, sibling] : [sibling, block],
      );
      tr.setSelection(TextSelection.create(tr.doc, movedTo + ($from.pos - before)));
      tr.scrollIntoView();
    }
    return true;
  };
}
