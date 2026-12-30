import { Link, useMatchRoute } from "@tanstack/react-router";
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { NavLink } from "#/components/nav-row";
import { SplitView } from "#/components/split-view";
import { WorkspaceFrame } from "#/components/workspace-frame";
import { prototypeResources } from "#/data/workspace-prototype";
import type { PrototypeResource } from "#/data/workspace-prototype";
import { panelLink, resourceLink } from "./-links";

const { channel, thread, task, page } = prototypeResources;
type PanelResource = typeof thread | typeof task;
type ViewMemory = { scrollTop: number; focusKey?: string };
const NavigationMemory = createContext<Map<string, ViewMemory> | null>(null);

const linkClass = "underline";
const headingClass = "text-xl/normal font-[650]";

export function PrototypeShell({ children }: { children: ReactNode }) {
  const matchRoute = useMatchRoute();
  const [memory] = useState(() => new Map<string, ViewMemory>());
  return (
    <NavigationMemory value={memory}>
      <WorkspaceFrame
        density="compact"
        title="Workspace navigation · ENG-108 prototype"
        navLabel="Workspace resources"
        nav={Object.values(prototypeResources).map((resource) => (
          <NavLink
            key={resource.id}
            {...resourceLink(resource)}
            label={resource.label}
            selected={!!matchRoute({ ...resourceLink(resource), includeSearch: false })}
          />
        ))}
      >
        {children}
      </WorkspaceFrame>
    </NavigationMemory>
  );
}

export function WorkspaceViews({
  primary,
  panel,
}: {
  primary: PrototypeResource;
  panel?: PanelResource;
}) {
  return (
    <SplitView
      primary={
        <ResourceView key={primary.id} resource={primary} region="primary" active={!panel} />
      }
      panel={panel && <ResourceView key={panel.id} resource={panel} region="panel" active />}
    />
  );
}

function ResourceView({
  resource,
  region,
  active,
}: {
  resource: PrototypeResource;
  region: "primary" | "panel";
  active: boolean;
}) {
  const memory = useContext(NavigationMemory);
  const viewKey = `${region}:${resource.id}`;
  const view = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const inPanel = region === "panel";
  const Container = inPanel ? "aside" : "main";
  const Heading = inPanel ? "h2" : "h1";
  const headingId = `wp-${region}-heading`;

  // A panel change doesn't remount the primary view. A path change restores the
  // remounted view from shell memory, independently of the router's window scroll.
  useLayoutEffect(() => {
    if (view.current) view.current.scrollTop = memory?.get(viewKey)?.scrollTop ?? 0;
  }, [memory, viewKey]);

  useLayoutEffect(() => {
    if (!active) return;
    const focusKey = memory?.get(viewKey)?.focusKey;
    const previous = Array.from(
      view.current?.querySelectorAll<HTMLElement>("[data-wp-focus]") ?? [],
    ).find((element) => element.dataset.wpFocus === focusKey);
    (previous ?? heading.current)?.focus({ preventScroll: true });
  }, [active, memory, viewKey]);

  const remember = (update: Partial<ViewMemory>) => {
    if (!memory) return;
    memory.set(viewKey, { scrollTop: 0, ...memory.get(viewKey), ...update });
  };

  return (
    <Container
      className="h-full space-y-3 overflow-auto p-4 wrap-anywhere"
      id={`wp-${region}`}
      aria-labelledby={headingId}
      ref={view}
      onScroll={(event) => remember({ scrollTop: event.currentTarget.scrollTop })}
      onFocus={(event) => {
        if (event.target instanceof HTMLElement && event.target.dataset.wpFocus) {
          remember({ focusKey: event.target.dataset.wpFocus });
        }
      }}
    >
      {inPanel && (
        <div className="flex flex-wrap justify-between gap-2">
          <Link className={linkClass} {...resourceLink(resource)} data-wp-focus="standalone">
            Open full view
          </Link>
          <Link
            className={linkClass}
            {...resourceLink(channel)}
            replace
            resetScroll={false}
            aria-label="Close contextual panel"
          >
            Close
          </Link>
        </div>
      )}
      <Heading id={headingId} ref={heading} tabIndex={-1} className={headingClass}>
        {resource.label}
      </Heading>
      <p>{resource.summary}</p>
      <ResourceContent resource={resource} inPanel={inPanel} />
    </Container>
  );
}

function ResourceContent({ resource, inPanel }: { resource: PrototypeResource; inPanel: boolean }) {
  switch (resource.kind) {
    case "channels":
      return (
        <>
          <Draft resource={resource} label="Channel draft" />
          <h2 className={headingClass}>Channel timeline</h2>
          <ol className="*:border-t *:border-border *:py-3">
            {Array.from({ length: 12 }, (_, index) => (
              <li key={index}>Earlier channel message {index + 1}</li>
            ))}
            <li>
              <strong>Agent note · Sign-in failure</strong>
              <p>Sign-in sometimes returns to the welcome screen. Related investigation below.</p>
              <Link className={linkClass} {...panelLink(thread)} data-wp-focus="open-thread">
                Open report thread
              </Link>
            </li>
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index}>Later channel message {index + 1}</li>
            ))}
          </ol>
        </>
      );
    case "threads":
      return (
        <>
          <p>Agent reply · See the investigation task for the next step.</p>
          <Draft resource={resource} label="Thread draft" />
          <p>
            <Link
              className={linkClass}
              {...(inPanel ? panelLink(task) : resourceLink(task))}
              data-wp-focus="open-task"
            >
              Open linked task
            </Link>
          </p>
        </>
      );
    case "tasks":
      return (
        <>
          <p>Status: investigating · Fixture task {task.id}</p>
          <p>
            <Link className={linkClass} {...resourceLink(page)} data-wp-focus="open-page">
              Read the authentication spec
            </Link>
          </p>
          <p>
            <Link
              className={linkClass}
              {...(inPanel ? panelLink(thread) : resourceLink(thread))}
              data-wp-focus="source-thread"
            >
              View source thread
            </Link>
          </p>
        </>
      );
    case "pages":
      return (
        <>
          <h2 className={headingClass}>Sign-in flow</h2>
          <p>Placeholder for the source document. Use browser Back to return to the task.</p>
          <p>
            <Link className={linkClass} {...resourceLink(task)} data-wp-focus="linked-task">
              Open standalone task
            </Link>
          </p>
        </>
      );
  }
}

function Draft({ resource, label }: { resource: PrototypeResource; label: string }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const key = `eng-108:draft:${resource.kind}:${resource.id}`;
  useLayoutEffect(() => {
    try {
      if (input.current) input.current.value = sessionStorage.getItem(key) ?? "";
    } catch {
      // Browser storage can be disabled; the mounted field still works.
    }
  }, [key]);

  return (
    <label className="block max-w-lg">
      {label} (not sent)
      <textarea
        ref={input}
        rows={2}
        className="block w-full resize-y border border-border bg-surface p-1.5"
        data-wp-focus="draft"
        onChange={(event) => {
          try {
            sessionStorage.setItem(key, event.currentTarget.value);
          } catch {
            // No persistence when storage is unavailable.
          }
        }}
      />
    </label>
  );
}
