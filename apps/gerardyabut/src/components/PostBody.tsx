import type { ComponentProps } from "react";
import Markdown, { type Components } from "react-markdown";

// A post's body (docs/BLOG_PLAN.md §1): Markdown, in the site's type.
// react-markdown renders no raw HTML (it shows as text) and its default
// URL filter drops javascript: and other unsafe links.

function Link({ href = "", children }: ComponentProps<"a">) {
  const external = /^https?:\/\//.test(href);
  return (
    <a
      href={href}
      className="text-ember underline underline-offset-4 hover:opacity-80"
      {...(external && { target: "_blank", rel: "noreferrer" })}
    >
      {children}
    </a>
  );
}

const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-12 font-display text-3xl font-semibold">{children}</h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-12 font-display text-2xl font-semibold">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-10 font-display text-xl font-semibold">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-8 font-display text-lg font-semibold">{children}</h4>
  ),
  p: ({ children }) => <p className="mt-6 leading-8">{children}</p>,
  a: ({ href, children }) => <Link href={href}>{children}</Link>,
  ul: ({ children }) => (
    <ul className="mt-6 list-disc space-y-2 pl-6 leading-8">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-6 list-decimal space-y-2 pl-6 leading-8">{children}</ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="mt-6 border-l-2 border-ember pl-4 text-muted-foreground italic">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-sm">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="mt-6 overflow-x-auto rounded-lg bg-surface p-4 text-sm leading-6 [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  hr: () => <hr className="mt-10 border-border" />,
  img: ({ src, alt }) =>
    typeof src === "string" && /^https:\/\//.test(src) ? (
      // A plain img: post images can live on any host.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt ?? ""} className="mt-6 rounded-lg" />
    ) : null,
};

export function PostBody({ markdown }: { markdown: string }) {
  return (
    <div className="text-base text-foreground/90 [&>:first-child]:mt-0">
      <Markdown components={components}>{markdown}</Markdown>
    </div>
  );
}
