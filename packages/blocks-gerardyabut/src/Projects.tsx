import type { ResolvedProps } from "@custom-cms/blocks";
import type { projects as config } from "./configs";
import type { GerardyabutTargets } from "./project";
import { FeaturedProject, ProjectCard } from "./ProjectCard";
import { safeHref } from "./safe";
import { SectionHeading } from "./SectionHeading";

export function Projects({
  anchor,
  eyebrow,
  heading,
  description,
  linkLabel,
  linkHref,
  projects = [],
}: ResolvedProps<typeof config, GerardyabutTargets>) {
  const featured = projects.find((p) => p.featured);
  const rest = projects.filter((p) => p !== featured);
  const link = linkLabel ? safeHref(linkHref) : undefined;

  return (
    <section id={anchor || undefined} className="mx-auto max-w-6xl px-6 py-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading
          eyebrow={eyebrow}
          title={heading}
          description={description}
        />
        {link && (
          <a
            href={link}
            className="text-sm font-medium text-ember transition-colors hover:text-foreground"
          >
            {linkLabel}
          </a>
        )}
      </div>

      {featured && <FeaturedProject project={featured} />}

      {rest.length > 0 && (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </section>
  );
}
