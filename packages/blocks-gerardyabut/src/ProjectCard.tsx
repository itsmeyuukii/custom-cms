import type { Project } from "./project";
import { safeHref, safeImage } from "./safe";

function Links({
  project,
  className,
  code,
  live,
}: {
  project: Project;
  className: string;
  code: string;
  live: string;
}) {
  const repo = safeHref(project.repoUrl);
  const demo = safeHref(project.demoUrl);
  return (
    <>
      {repo && (
        <a href={repo} target="_blank" rel="noreferrer" className={className}>
          {code}
        </a>
      )}
      {demo && (
        <a href={demo} target="_blank" rel="noreferrer" className={className}>
          {live}
        </a>
      )}
    </>
  );
}

function Tags({ project }: { project: Project }) {
  if (!project.tags?.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {project.tags.map((tag) => (
        <li
          key={tag.label}
          className="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground"
        >
          {tag.label}
        </li>
      ))}
    </ul>
  );
}

function Picture({
  project,
  className,
}: {
  project: Project;
  className: string;
}) {
  const image = safeImage(project.image);
  if (!image) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a library component, used by apps with different image setups; the URL is checked by safeImage
    <img
      src={image.url}
      alt={image.alt ?? project.title}
      loading="lazy"
      className={className}
    />
  );
}

export function FeaturedProject({ project }: { project: Project }) {
  return (
    <article className="group mt-12 grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-2">
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary md:aspect-auto">
        <Picture
          project={project}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-col justify-center p-8 md:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-ember">
          {project.category ? `Featured — ${project.category}` : "Featured"}
        </p>
        <h3 className="mt-4 font-display text-3xl font-bold text-card-foreground">
          {project.title}
        </h3>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          {project.description}
        </p>
        <div className="mt-6">
          <Tags project={project} />
        </div>
        <div className="mt-8 flex gap-4 text-sm font-medium">
          <Links
            project={project}
            code="View code ↗"
            live="Live site ↗"
            className="text-ember transition-colors hover:text-foreground"
          />
        </div>
      </div>
    </article>
  );
}

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-ember/50">
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
        <Picture
          project={project}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {project.category && (
          <span className="absolute left-4 top-4 rounded-full bg-background/70 px-3 py-1 text-xs font-medium text-foreground backdrop-blur-sm">
            {project.category}
          </span>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-card-foreground transition-colors group-hover:text-ember">
            {project.title}
          </h3>
          {project.year && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {project.year}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {project.description}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Tags project={project} />
          <div className="flex gap-3 text-xs font-medium">
            <Links
              project={project}
              code="Code ↗"
              live="Live ↗"
              className="text-muted-foreground transition-colors hover:text-ember"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
