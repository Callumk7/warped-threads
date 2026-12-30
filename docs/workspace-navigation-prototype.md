# ENG-108 · Workspace navigation prototype

This development-only spike uses four monochrome fixtures. It does not add app-level tabs, a real composer, task mutations, or a backend. Its sidebar and resizable panel are now shared components (`src/components/workspace-frame.tsx` and `split-view.tsx`), also used by the workspace at `/`.

## Try it

Run `vp run dev` and open `http://localhost:3000/dev/workspace` (use the port printed by Vite). The route redirects to `#development`. It is not linked from the home page and is blocked in production.

1. Toggle **Hide sidebar** / **Show sidebar**. Type in **Channel draft**, then scroll to **Agent note · Sign-in failure** and open **Open report thread**. The channel stays visible at the same scroll position.
2. Type a **Thread draft**. Drag the divider, or Tab to **Resize contextual panel** and use Left/Right (Home/End set the limits). Click **Open linked task**, then **Read the authentication spec**.
3. Use browser Back three times. Expect task panel → thread panel → channel only. The last focused resource link is restored in each view. The channel returns to the report at the same offset, and both drafts are still present when you revisit their views. Browser Forward retraces the same path.
4. With the task panel open, choose **Open full view**. It renders the same task content as a standalone route. Back restores the panel. Ctrl/Cmd-click **Open full view** to check that the standalone task opens in a new browser tab without changing the original tab.
5. Paste the links below directly and refresh. The URL restores the open resource/panel. A refresh in the same tab also restores drafts after hydration. Try **Close** from a direct panel link: it stays on the channel rather than going back to another site.

| View                   | Path from the dev origin                                 |
| ---------------------- | -------------------------------------------------------- |
| Channel                | `/dev/workspace/channels/development`                    |
| Channel + thread panel | `/dev/workspace/channels/development?thread=auth-report` |
| Channel + task panel   | `/dev/workspace/channels/development?task=auth-fix`      |
| Standalone task        | `/dev/workspace/tasks/auth-fix`                          |
| Standalone thread      | `/dev/workspace/threads/auth-report`                     |
| Source page            | `/dev/workspace/pages/auth-spec`                         |

Unknown, malformed or conflicting panel parameters open no panel. Standalone paths don't render contextual panels.

## History and close recommendation

- **Push** on deliberate resource changes: opening a panel, following a resource link within it, or navigating to a full page. Back/Forward should retrace these choices. Don't write history for resize, sidebar collapse, focus or draft edits.
- **Replace** the current URL on explicit Close, removing only panel selection and leaving the primary view in place. Keep Close distinct from browser Back; a copied link or new tab need not have an in-app predecessor. Restore focus to the most recently focused primary control, otherwise to its heading.
- Replacing only the current entry means Back after Close can revisit an earlier panel (e.g. `channel → thread → task → Close → Back` returns to the thread). A single open followed by Close can produce two identical channel entries. Keep the predictable deep-link behavior for now; revisit deduplication if it is confusing in real use, rather than adding a separate panel stack or using unconditional `history.back()`.

## Findings and gaps

- Checked in headless Chromium: sidebar, drag and keyboard resize, the workflow and Back/Forward, standalone task, modifier-click to a new tab, direct links, refresh, explicit close, invalid panel selection, draft/focus/scroll restoration and the narrow stacked layout. Other browsers and assistive technology were not checked.
- Scroll and focus are stored by resource and view region, not per history entry, and last only while the shell is mounted. Refresh does not restore the prior scroll offset, focus/caret, sidebar state or panel width. The original narrow layout stacked the panel under the channel. The shared layout now covers the channel with the panel below 1024px, and collapses the sidebar by default below 768px.
- Drafts are plain text in tab-scoped `sessionStorage`, not sent or synced. An independent new tab has no draft; browsers can initially copy session storage when a new tab keeps its opener. Persistence degrades if storage is disabled. The spike does not test live updates or how changing content affects scroll anchoring.
