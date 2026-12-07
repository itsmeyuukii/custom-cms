import type { ResolvedProps } from "@custom-cms/blocks";
import type { projectArchive } from "./configs";
import type { TerminalProject, TerminalTargets } from "./project";
import { safeHref } from "./safe";
import { pad, Section, SectionHeading } from "./Section";

/** A project's links, in this order, each only when it's set and safe. */
function projectLinks(project: TerminalProject) {
  return [
    { label: "Case study", href: safeHref(project.caseStudyUrl) },
    { label: "Live", href: safeHref(project.demoUrl) },
    { label: "GitHub", href: safeHref(project.repoUrl) },
  ].filter((link): link is { label: string; href: string } => !!link.href);
}

export function ProjectArchive({
  anchor,
  scheme,
  index,
  heading,
  description,
  projects = [],
}: ResolvedProps<typeof projectArchive, TerminalTargets>) {
  return (
    <Section anchor={anchor} scheme={scheme}>
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <SectionHeading index={index} heading={heading} />
        {description && (
          <p className="t-muted mt-4 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {projects.map((project, i) => {
            const links = projectLinks(project);
            return (
              <article key={project.id} className="t-panel flex flex-col p-5">
                <p className="t-muted flex justify-between text-xs">
                  <span className="t-accent">{pad(i)}</span>
                  {project.year && <span>{project.year}</span>}
                </p>
                <h3 className="mt-3 text-lg font-semibold">{project.title}</h3>
                <p className="t-muted mt-2 flex-1 text-sm leading-relaxed">
                  {project.description}
                </p>
                {project.tags && project.tags.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2 text-xs">
                    {project.tags.map((tag, j) => (
                      <li
                        key={`${j}-${tag.label}`}
                        className="t-rule rounded border px-2 py-0.5"
                      >
                        {tag.label}
                      </li>
                    ))}
                  </ul>
                )}
                {links.length > 0 && (
                  <p className="t-rule mt-5 flex flex-wrap gap-4 border-t pt-4 text-sm">
                    {links.map((link) => (
                      <a
                        key={link.label}
                        href={link.href}
                        className="t-accent hover:underline"
                      >
                        {link.label}
                      </a>
                    ))}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </Section>
  );
}
