import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/PostCard";
import { blogHref, parsePageParam } from "@/lib/blog";
import { listPosts } from "@/lib/cms";

// The blog's list (docs/BLOG_PLAN.md §2): newest published first, 10 a
// page, optionally one category. Cached like the fetch (60 seconds).

export const metadata: Metadata = {
  title: "Blog",
  alternates: {
    canonical: "/blog",
    types: { "application/rss+xml": "/blog/rss.xml" },
  },
};

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const category =
    typeof params.category === "string" ? params.category : undefined;
  if (page === null || Array.isArray(params.category)) notFound();

  const list = await listPosts({ page, category });
  // An unknown category, or a page past the end.
  if (!list || page > list.pageCount) notFound();

  const categorySlug = list.category?.slug;
  return (
    <div className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="font-display text-4xl font-semibold">
        {list.category ? list.category.name : "Blog"}
      </h1>
      {list.category && (
        <p className="mt-3 text-sm text-muted-foreground">
          <Link href="/blog" className="text-ember hover:opacity-80">
            All posts
          </Link>
        </p>
      )}
      {list.posts.length === 0 ? (
        <p className="mt-10 text-muted-foreground">No posts yet.</p>
      ) : (
        <ul className="mt-10 flex flex-col gap-6">
          {list.posts.map((post) => (
            <li key={post.id}>
              <PostCard post={post} />
            </li>
          ))}
        </ul>
      )}
      {list.pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="mt-12 flex items-center justify-between text-sm"
        >
          {page > 1 ? (
            <Link
              href={blogHref({ page: page - 1, category: categorySlug })}
              className="text-ember hover:opacity-80"
            >
              ← Newer posts
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {page} of {list.pageCount}
          </span>
          {page < list.pageCount ? (
            <Link
              href={blogHref({ page: page + 1, category: categorySlug })}
              className="text-ember hover:opacity-80"
            >
              Older posts →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
