// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { Composer } from "../composer";

let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.querySelector("div")!);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

async function renderComposer(defaultDraft?: string) {
  const onDraftChange = vi.fn();
  const onSend = vi.fn();
  await act(async () =>
    root.render(
      <Composer
        placeholder="Message #design"
        defaultDraft={defaultDraft}
        onDraftChange={onDraftChange}
        onSend={onSend}
      />,
    ),
  );
  return { onDraftChange, onSend, input: document.querySelector("textarea")! };
}

async function press(input: HTMLTextAreaElement, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
    cancelable: true,
    ...init,
  });
  await act(async () => input.dispatchEvent(event));
  return event;
}

it("restores a multiline draft, sends it once on Enter and clears it", async () => {
  const draft = "First line\n\n  indented\nLast line";
  const { input, onDraftChange, onSend } = await renderComposer(`${draft}\n`);
  expect(input.value).toBe(`${draft}\n`);
  expect(onDraftChange).not.toHaveBeenCalled();

  expect((await press(input)).defaultPrevented).toBe(true);
  expect(onSend.mock.calls).toEqual([[draft]]);
  expect(onDraftChange.mock.calls).toEqual([[""]]);
  expect(input.value).toBe("");
});

it("reports the untrimmed draft on each edit", async () => {
  const { input, onDraftChange, onSend } = await renderComposer("Start");
  await act(async () => {
    // Skips the setter React puts on the element, which would hide the change from it.
    Reflect.set(HTMLTextAreaElement.prototype, "value", "Start\nmore \n", input);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(onDraftChange.mock.calls).toEqual([["Start\nmore \n"]]);
  expect(onSend).not.toHaveBeenCalled();
});

it.each<[string, KeyboardEventInit]>([
  ["Shift+Enter", { shiftKey: true }],
  ["Enter during IME composition", { isComposing: true }],
])("leaves %s to the browser", async (_, init) => {
  const { input, onDraftChange, onSend } = await renderComposer("Draft");
  expect((await press(input, init)).defaultPrevented).toBe(false);
  expect(onSend).not.toHaveBeenCalled();
  expect(onDraftChange).not.toHaveBeenCalled();
  expect(input.value).toBe("Draft");
});

it("describes the field with its keyboard shortcuts", async () => {
  const { input } = await renderComposer();
  const hint = document.getElementById(input.getAttribute("aria-describedby")!);
  expect(hint?.textContent).toBe("Enter to send, Shift+Enter for a new line");
});
