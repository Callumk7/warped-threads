import { useId, useRef, useState, useSyncExternalStore } from "react";
import type { MouseEvent, ReactNode } from "react";

import { Button } from "./button";
import type { Density } from "./density";

const wideQuery = "(min-width: 48rem)"; // Tailwind's `md`, which the classes below rely on.

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(wideQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Full-height header, collapsible sidebar and content area. The sidebar is always compact. */
export function WorkspaceFrame({
  title,
  navLabel,
  nav,
  density,
  children,
}: {
  title: ReactNode;
  navLabel: string;
  nav: ReactNode;
  density: Density;
  children: ReactNode;
}) {
  const navId = useId();
  const content = useRef<HTMLDivElement>(null);
  const wide = useSyncExternalStore(
    subscribeToWidth,
    () => window.matchMedia(wideQuery).matches,
    () => true,
  );
  // `null` follows the screen width. Until hydration, only CSS knows the width.
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? wide;

  function onNavClick(event: MouseEvent) {
    // The router prevents the default action only when it navigates in this tab.
    if (wide || !event.defaultPrevented) return;
    setChoice(null);
    // The clicked link is about to be hidden, so don't leave focus on it.
    content.current?.focus();
  }

  return (
    <div data-density={density} className="flex h-dvh flex-col text-ui">
      <header className="flex items-center gap-stack border-b border-border px-row-x py-2">
        <Button aria-expanded={open} aria-controls={navId} onClick={() => setChoice(!open)}>
          {/* Both labels render so the first paint on a narrow screen is right. */}
          {choice === null ? (
            <>
              <span className="max-md:hidden">Hide sidebar</span>
              <span className="md:hidden">Show sidebar</span>
            </>
          ) : open ? (
            "Hide sidebar"
          ) : (
            "Show sidebar"
          )}
        </Button>
        <span className="min-w-0 truncate font-[650]">{title}</span>
      </header>
      <div className="flex min-h-0 flex-1 max-md:flex-col">
        <nav
          id={navId}
          aria-label={navLabel}
          data-density="compact"
          onClick={onNavClick}
          className={`w-64 shrink-0 overflow-auto border-r border-border bg-surface-muted py-2 text-ui max-md:max-h-1/2 max-md:w-full max-md:border-r-0 max-md:border-b ${
            choice === null ? "max-md:hidden" : open ? "" : "hidden"
          }`}
        >
          {nav}
        </nav>
        <div ref={content} tabIndex={-1} className="min-h-0 min-w-0 flex-1 outline-none">
          {children}
        </div>
      </div>
    </div>
  );
}
