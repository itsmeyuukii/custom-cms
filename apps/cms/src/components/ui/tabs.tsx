"use client";

// Tabs for an edit view (docs/ADMIN_UI_PLAN.md §6). Every panel stays
// rendered, only hidden, so the form around it submits every field. A
// field the browser finds invalid brings its tab forward, so the
// browser can show its message.

import clsx from "clsx";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export function Tabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { label: string; content: ReactNode }[];
}) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabId = (i: number) => `${id}-tab-${i}`;
  const panelId = (i: number) => `${id}-panel-${i}`;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-4 border-b border-line"
      >
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            id={tabId(i)}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={panelId(i)}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={onKeyDown}
            className={clsx(
              "-mb-px border-b-2 px-1 pb-2 text-sm font-medium",
              i === active
                ? "border-accent text-fg"
                : "border-transparent text-fg-muted hover:text-fg",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div
          key={tab.label}
          id={panelId(i)}
          role="tabpanel"
          aria-labelledby={tabId(i)}
          hidden={i !== active}
          // `invalid` doesn't bubble: caught on the way down instead.
          onInvalidCapture={() => setActive(i)}
          className="pt-6"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
