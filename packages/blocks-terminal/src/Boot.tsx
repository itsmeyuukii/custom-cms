import type { ResolvedProps } from "@custom-cms/blocks";
import type { boot } from "./configs";
import { Section } from "./Section";

/** Time between one line starting to type and the next. */
const LINE_DELAY_MS = 450;

export function Boot({
  anchor,
  scheme,
  prompt,
  lines = [],
}: ResolvedProps<typeof boot>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <div className="t-panel overflow-hidden">
          <div
            aria-hidden
            className="t-rule flex items-center gap-2 border-b px-4 py-3"
          >
            <span className="size-2.5 rounded-full bg-[var(--t-line)]" />
            <span className="size-2.5 rounded-full bg-[var(--t-line)]" />
            <span className="size-2.5 rounded-full bg-[var(--t-accent)]" />
          </div>
          <div className="space-y-2 p-5 text-sm leading-relaxed sm:p-8 sm:text-base">
            {lines.map((line, i) => (
              <p key={`${i}-${line.text}`} className="flex gap-3">
                {prompt && (
                  <span className="t-accent shrink-0 select-none">
                    {prompt}
                  </span>
                )}
                <span
                  className="t-boot-line"
                  style={{ animationDelay: `${i * LINE_DELAY_MS}ms` }}
                >
                  {line.text}
                </span>
              </p>
            ))}
            <p className="flex gap-3">
              {prompt && (
                <span className="t-accent shrink-0 select-none">{prompt}</span>
              )}
              <span aria-hidden className="t-cursor" />
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}
