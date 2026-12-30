import { ReactRenderer } from "@tiptap/react";
import type { MentionItem, MentionPopup } from "./-extensions";

type ListProps = {
  items: MentionItem[];
  selected: number;
  onSelect: (item: MentionItem) => void;
};

function MentionList({ items, selected, onSelect }: ListProps) {
  return (
    <ul className="border border-border bg-surface" aria-label="Resources">
      {items.length === 0 && <li>No matching resource</li>}
      {items.map((item, index) => (
        <li key={`${item.refType}:${item.id}`}>
          <button
            type="button"
            data-selected={index === selected || undefined}
            className="w-full px-2 py-1 text-left data-selected:bg-surface-selected"
            // Keeps focus, and so the suggestion, in the editor.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(item)}
          >
            {item.label} <small>{item.refType}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

export const mentionPopup: MentionPopup = () => {
  let list: ReactRenderer<unknown, ListProps>;
  let unmount = () => {};
  let current: ListProps;
  const show = (next: Partial<ListProps>) => {
    current = { ...current, ...next };
    list.updateProps(current);
  };
  return {
    onStart(props) {
      current = { items: props.items, selected: 0, onSelect: props.command };
      list = new ReactRenderer(MentionList, { editor: props.editor, props: current });
      unmount = props.mount(list.element);
    },
    onUpdate: (props) => show({ items: props.items, selected: 0, onSelect: props.command }),
    onKeyDown({ event }) {
      const { items, selected, onSelect } = current;
      if (items.length === 0) return false;
      if (event.key === "ArrowDown") show({ selected: (selected + 1) % items.length });
      else if (event.key === "ArrowUp")
        show({ selected: (selected + items.length - 1) % items.length });
      else if (event.key === "Enter" || event.key === "Tab") onSelect(items[selected]);
      else return false;
      return true;
    },
    onExit() {
      unmount();
      list.destroy();
    },
  };
};
