import { useId, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

const minPanel = 25;
const maxPanel = 55;

/**
 * A primary view with an optional resizable panel beside it. Below `lg` the panel covers the
 * primary view, which stays mounted and laid out so it keeps its scroll position and drafts.
 */
export function SplitView({ primary, panel }: { primary: ReactNode; panel?: ReactNode }) {
  const panelId = useId();
  const [width, setWidth] = useState(36);
  const resize = (value: number) =>
    setWidth(Math.min(maxPanel, Math.max(minPanel, Math.round(value))));

  return (
    <div className="relative flex h-full" style={{ "--panel-width": `${width}%` } as CSSProperties}>
      <div className={`min-w-0 flex-1 ${panel ? "max-lg:invisible" : ""}`}>{primary}</div>
      {panel ? (
        <>
          <div
            className="w-2 shrink-0 cursor-col-resize touch-none border-x border-border bg-surface-selected hover:bg-border focus-visible:bg-border max-lg:hidden"
            role="separator"
            aria-label="Resize contextual panel"
            aria-controls={panelId}
            aria-orientation="vertical"
            aria-valuemin={minPanel}
            aria-valuemax={maxPanel}
            aria-valuenow={width}
            aria-valuetext={`${width}% of content area`}
            tabIndex={0}
            onKeyDown={(event) => {
              const next = new Map([
                ["ArrowLeft", width + 2],
                ["ArrowRight", width - 2],
                ["Home", minPanel],
                ["End", maxPanel],
              ]).get(event.key);
              if (next === undefined) return;
              event.preventDefault();
              resize(next);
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
          <div
            id={panelId}
            className="shrink-0 bg-surface max-lg:absolute max-lg:inset-0 lg:w-(--panel-width)"
          >
            {panel}
          </div>
        </>
      ) : null}
    </div>
  );
}
