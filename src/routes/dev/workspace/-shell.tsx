import { Link } from "@tanstack/react-router";
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { prototypeResources } from "#/data/workspace-prototype";
import type { PrototypeResource } from "#/data/workspace-prototype";
import { panelLink, resourceLink } from "./-links";

const { channel, thread, task, page } = prototypeResources;
type PanelResource = typeof thread | typeof task;
type ViewMemory = { scrollTop: number; focusKey?: string };
const NavigationMemory = createContext<Map<string, ViewMemory> | null>(null);

export function PrototypeShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [memory] = useState(() => new Map<string, ViewMemory>());
  return (
    <NavigationMemory value={memory}>
      <div className="wp-shell" data-sidebar-collapsed={collapsed}>
        <header className="wp-header">
          <button
            aria-expanded={!collapsed}
            aria-controls="wp-sidebar"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? "Show sidebar" : "Hide sidebar"}
          </button>
          <span>Workspace navigation · ENG-108 prototype</span>
        </header>
        <nav id="wp-sidebar" aria-label="Workspace resources" hidden={collapsed}>
          <p>Workspace</p>
          {Object.values(prototypeResources).map((resource) => (
            <Link
              key={resource.id}
              {...resourceLink(resource)}
              activeOptions={{ exact: true, includeSearch: false }}
            >
              {resource.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </NavigationMemory>
  );
}

const minPanel = 25;
const maxPanel = 55;

export function WorkspaceViews({
  primary,
  panel,
}: {
  primary: PrototypeResource;
  panel?: PanelResource;
}) {
  const [width, setWidth] = useState(32);
  const resize = (value: number) =>
    setWidth(Math.min(maxPanel, Math.max(minPanel, Math.round(value))));
  return (
    <div
      className="wp-views"
      data-panel-open={!!panel}
      style={{ "--wp-panel-width": `${width}%` } as CSSProperties}
    >
      <ResourceView key={primary.id} resource={primary} region="primary" active={!panel} />
      {panel && (
        <>
          <div
            className="wp-divider"
            role="separator"
            aria-label="Resize contextual panel"
            aria-controls="wp-panel"
            aria-orientation="vertical"
            aria-valuemin={minPanel}
            aria-valuemax={maxPanel}
            aria-valuenow={width}
            aria-valuetext={`${width}% of content area`}
            tabIndex={0}
            onKeyDown={(event) => {
              const next = {
                ArrowLeft: width + 2,
                ArrowRight: width - 2,
                Home: minPanel,
                End: maxPanel,
              };
              if (!(
                event.key === "ArrowLeft" ||
                event.key === "ArrowRight" ||
                event.key === "Home" ||
                event.key === "End"
              ))
                return;
              event.preventDefault();
              resize(next[event.key]);
            }}
            onPointerDown={(event) => {
              if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
              if (bounds?.width) resize((100 * (bounds.right - event.clientX)) / bounds.width);
            }}
          />
          <ResourceView key={panel.id} resource={panel} region="panel" active />
        </>
      )}
    </div>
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
      className="wp-view"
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
        <div className="wp-panel-actions">
          <Link {...resourceLink(resource)} data-wp-focus="standalone">
            Open full view
          </Link>
          <Link
            {...resourceLink(channel)}
            replace
            resetScroll={false}
            aria-label="Close contextual panel"
          >
            Close
          </Link>
        </div>
      )}
      <Heading id={headingId} ref={heading} tabIndex={-1}>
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
          <h2>Channel timeline</h2>
          <ol className="wp-timeline">
            {Array.from({ length: 12 }, (_, index) => (
              <li key={index}>Earlier channel message {index + 1}</li>
            ))}
            <li>
              <strong>Agent note · Sign-in failure</strong>
              <p>Sign-in sometimes returns to the welcome screen. Related investigation below.</p>
              <Link {...panelLink(thread)} data-wp-focus="open-thread">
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
            <Link {...(inPanel ? panelLink(task) : resourceLink(task))} data-wp-focus="open-task">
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
            <Link {...resourceLink(page)} data-wp-focus="open-page">
              Read the authentication spec
            </Link>
          </p>
          <p>
            <Link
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
          <h2>Sign-in flow</h2>
          <p>Placeholder for the source document. Use browser Back to return to the task.</p>
          <p>
            <Link {...resourceLink(task)} data-wp-focus="linked-task">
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
    <label className="wp-draft">
      {label} (not sent)
      <textarea
        ref={input}
        rows={2}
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
