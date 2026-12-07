import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { PostBody } from "@/components/PostBody";
import { PostMeta } from "@/components/PostCard";
import { blogPostingJsonLd } from "@/lib/blog";
import { getPost, getRedirect, getSite } from "@/lib/cms";
import { postMetadata, toSeoSite } from "@/lib/seo";

// A post (docs/BLOG_PLAN.md §2). Rendered on first request, then cached
// like the fetch (60 seconds). In Draft Mode, its newest draft, uncached
// (§4).

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { isEnabled: draft } = await draftMode();
  const [post, site] = await Promise.all([getPost(slug, { draft }), getSite()]);
  return post ? postMetadata(post, toSeoSite(site), { draft }) : {};
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const { isEnabled: draft } = await draftMode();
  const [post, site] = await Promise.all([getPost(slug, { draft }), getSite()]);
  if (!post) {
    // An old address of a post that moved (docs/BLOG_PLAN.md §5).
    const to = await getRedirect(`/blog/${slug}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  const jsonLd = blogPostingJsonLd(post, {
    name: site.settings?.name ?? site.name,
    domain: site.domain,
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-20">
      <script
        type="application/ld+json"
        // JSON in a script tag: "<" escaped so content can't close it.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\u003c"),
        }}
      />
      <article>
        <header className="flex flex-col gap-4">
          <h1 className="font-display text-4xl font-semibold">{post.title}</h1>
          <PostMeta post={post} />
        </header>
        {post.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.cover.url}
            alt={post.cover.alt ?? ""}
            className="mt-10 w-full rounded-xl"
          />
        )}
        <div className="mt-10">
          <PostBody markdown={post.body ?? ""} />
        </div>
      </article>
    </div>
  );
}
