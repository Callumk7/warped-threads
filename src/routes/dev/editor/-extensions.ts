import { Extension } from "@tiptap/core";
import type { Extensions, JSONContent } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Mention } from "@tiptap/extension-mention";
import type { MentionNodeAttrs } from "@tiptap/extension-mention";
import { TableKit } from "@tiptap/extension-table";
import { UniqueID } from "@tiptap/extension-unique-id";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import type { SuggestionOptions } from "@tiptap/suggestion";
import { prototypeResources } from "#/data/workspace-prototype";
import type { ResourceRef } from "#/domain/resource-ref";

export type MentionItem = MentionNodeAttrs & { refType: ResourceRef["type"]; label: string };
export type MentionPopup = SuggestionOptions<MentionItem, MentionItem>["render"];

const mentionItems = Object.entries(prototypeResources).map(
  ([refType, { id, label }]) => ({ refType, id, label }) as MentionItem,
);

function resourceMention(popup?: MentionPopup) {
  return Mention.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        // With `id`, this makes a ResourceRef. The label is a snapshot, not a live title.
        refType: {
          default: null,
          parseHTML: (element) => element.getAttribute("data-ref-type"),
          renderHTML: ({ refType }) => ({ "data-ref-type": refType }),
        },
      };
    },
  }).configure({
    HTMLAttributes: { class: "rounded-sm bg-surface-selected px-[0.2rem]" },
    suggestion: {
      items: ({ query }) =>
        mentionItems.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase())),
      render: popup,
    },
  });
}

export function pageExtensions(popup?: MentionPopup): Extensions {
  return [
    StarterKit,
    TableKit,
    TaskList,
    TaskItem.configure({ nested: true }),
    resourceMention(popup),
    // Only blocks that directly hold text. Wrapping a paragraph in a list or quote keeps the
    // paragraph's ID, whereas the wrapper is a new node.
    UniqueID.configure({ attributeName: "blockId", types: ["paragraph", "heading", "codeBlock"] }),
    Markdown,
  ];
}

export function composerExtensions(
  popup: MentionPopup,
  onSend: (content: JSONContent, text: string) => void,
): Extensions {
  return [
    StarterKit.configure({ heading: false, horizontalRule: false, trailingNode: false }),
    resourceMention(popup),
    Extension.create({
      name: "sendMessage",
      addKeyboardShortcuts() {
        const send = () => {
          if (this.editor.getText().trim()) {
            onSend(this.editor.getJSON(), this.editor.getText({ blockSeparator: "\n" }));
            this.editor.commands.clearContent();
          }
          return true;
        };
        return {
          // Enter still adds a line or item inside code blocks and lists.
          Enter: () =>
            !this.editor.isActive("listItem") && !this.editor.isActive("codeBlock") && send(),
          "Mod-Enter": send,
        };
      },
    }),
  ];
}
