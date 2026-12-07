import Link from "next/link";
import type { CmsPost } from "@/lib/cms";
import { blogHref, formatPostDate, postPath } from "@/lib/blog";

// One post in the blog's list (docs/BLOG_PLAN.md §2).

export function PostMeta({ post }: { post: CmsPost }) {
  const date = formatPostDate(post.publishedAt);
  if (!date && !post.category) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
      {date && <time dateTime={post.publishedAt}>{date}</time>}
      {date && post.category && <span aria-hidden="true">·</span>}
      {post.category && (
        <Link
          href={blogHref({ page: 1, category: post.category.slug })}
          className="text-ember hover:opacity-80"
        >
          {post.category.name}
        </Link>
      )}
    </p>
  );
}

export function PostCard({ post }: { post: CmsPost }) {
  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-start">
      {post.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.cover.url}
          alt={post.cover.alt ?? ""}
          className="aspect-video w-full rounded-lg object-cover sm:w-56"
        />
      )}
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-semibold">
          <Link href={postPath(post.slug)} className="hover:text-ember">
            {post.title}
          </Link>
        </h2>
        <PostMeta post={post} />
        {post.excerpt && (
          <p className="leading-7 text-muted-foreground">{post.excerpt}</p>
        )}
      </div>
    </article>
  );
}
