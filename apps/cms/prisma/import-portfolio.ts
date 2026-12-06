// Imports the gerardyabut portfolio's content (docs/BLOCK_LIBRARIES_PLAN.md
// §6): the site's settings, its projects and a published `home` page built
// from the portfolio blocks. Run once per database, so the frontend has
// something to render; after that the content is edited in the admin.
//
// Usage, inside apps/cms/:
//   npx tsx prisma/import-portfolio.ts              (creates what's missing)
//   npx tsx prisma/import-portfolio.ts --overwrite  (also replaces it)
// Against another database, override DATABASE_URL for that one command
// (docs/SEEDING.md); never edit .env to point at production.
//
// Idempotent: settings, each project and the home page are only written
// when missing, so a second run can't undo edits made in the admin.
// --overwrite replaces all three with the content below.
// Everything is validated against the code's configs before any write.

import "dotenv/config";
import { blockConfigs } from "../src/components/blocks/configs";
import { projects as projectsCollection } from "../src/collections/projects";
import { validateDocumentData } from "../src/collections/validation";
import { assertValidBlock } from "../src/lib/block-validation";
import { checkStoredContent } from "../src/lib/content-check";
import { prisma } from "../src/lib/prisma";
import { gerardyabut } from "../src/sites/gerardyabut.site";
import { validateSiteSettings } from "../src/sites/settings";

const overwrite = process.argv.includes("--overwrite");

const GITHUB = "https://github.com/itsmeyuukii";

const settings = {
  name: "Gerard Yabut",
  role: "Software Engineer",
  location: "Shanghai, China",
  navLinks: [
    { label: "Work", href: "#work" },
    { label: "Services", href: "#services" },
    { label: "About", href: "#about" },
    { label: "Contact", href: "#contact" },
  ],
  socials: [{ label: "GitHub", href: GITHUB }],
};

// In the order the Projects block shows them; the first featured one is
// shown large. No images: they're uploads, added in the admin.
const projects = [
  {
    title: "Custom CMS",
    slug: "custom-cms",
    category: "Full-Stack App",
    year: "2026",
    description:
      "The headless, multi-site CMS behind this site: typed block libraries, collections, site settings, role-based access and a versioned REST API. Built in small, reviewed phases, each one designed first, tested first and merged only when CI passes.",
    tags: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"].map((label) => ({
      label,
    })),
    repoUrl: `${GITHUB}/custom-cms`,
    featured: true,
  },
  {
    title: "Tulip website rebuild",
    slug: "tulip-website",
    category: "Front-End",
    year: "2026",
    description:
      "Contributed components to the rebuilt tulip.co marketing site, and built Markdown (.md) versions of some of its pages so they can be read by AI tools and other software.",
    tags: ["Components", "Markdown routes"].map((label) => ({ label })),
    demoUrl: "https://tulip.co/",
  },
  {
    title: "MSG Homes",
    slug: "msg-homes",
    category: "Full-Stack Website",
    description:
      "A real estate website for My Saving Grace Realty: property listings with search and filters, a page per property, a form for owners selling their property, and Google sign-in.",
    tags: ["PHP", "CodeIgniter 4"].map((label) => ({ label })),
    demoUrl: "https://www.msg-homes.com/",
  },
];

// The home page's blocks, top to bottom, with project slugs where the
// Projects block stores ids (filled in once the projects exist).
function homeBlocks(projectIds: string[]): { key: string; data: unknown }[] {
  return [
    {
      key: "gerardyabut-hero",
      data: {
        eyebrow: `${settings.role} · ${settings.location}`,
        heading:
          "I design and build software that solves real problems, from backend systems to polished products.",
        primaryLabel: "View my work",
        primaryHref: "#work",
        secondaryLabel: "Get in touch",
        secondaryHref: "#contact",
      },
    },
    {
      key: "gerardyabut-projects",
      data: {
        anchor: "work",
        eyebrow: "Selected work",
        heading: "Software I've built and contributed to.",
        description:
          "My own projects and client work. For client sites, only the parts I worked on.",
        projects: projectIds,
      },
    },
    {
      key: "gerardyabut-services",
      data: {
        anchor: "services",
        eyebrow: "Services",
        heading: "What I can do for you.",
        services: [
          {
            title: "Full-Stack Development",
            description:
              "Web applications end to end, from the database schema to deployment, with clean APIs and tested code.",
          },
          {
            title: "Front-End & Components",
            description:
              "Reusable, accessible components and pages, built to fit an existing design system and CMS.",
          },
          {
            title: "AI-Assisted Delivery",
            description:
              "I use AI coding tools (Claude Code) inside a reviewed process: I write and approve a design doc, the work lands in small test-first pull requests, and CI must pass before anything merges. Faster delivery, with the same review bar.",
          },
        ],
      },
    },
    {
      key: "gerardyabut-about",
      data: {
        anchor: "about",
        eyebrow: "About",
        heading: "Software built with intent.",
        body: "I'm a software engineer based in Shanghai. I care about the details most people never notice: a clean abstraction, a fast query, a failure mode handled before it happens. My work sits where solid engineering meets thoughtful product design.",
      },
    },
    {
      key: "gerardyabut-contact",
      data: {
        anchor: "contact",
        eyebrow: "Let's talk",
        heading: "Have a project in mind?",
        body: "I'm open to new work. Tell me about your idea and let's make it real.",
        buttonLabel: "Find me on GitHub",
        buttonHref: GITHUB,
      },
    },
  ];
}

function fail(message: string): never {
  throw new Error(`import-portfolio: ${message}`);
}

async function main() {
  // Everything checked before the first write.
  const checkedSettings = validateSiteSettings(gerardyabut, settings);
  if (!checkedSettings.ok) fail(`settings: ${checkedSettings.message}`);
  for (const project of projects) {
    const result = validateDocumentData(projectsCollection, project);
    if (!result.ok) fail(`project "${project.slug}": ${result.message}`);
  }
  // Placeholder ids: only the shape is checked here; the real ids are
  // checked again before the page is written.
  for (const block of homeBlocks(projects.map((p) => p.slug))) {
    assertValidBlock(block.key, block.data);
  }

  const author = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!author) fail("no user to author the home page; run the seed first");

  const site = await prisma.site.upsert({
    where: { slug: gerardyabut.slug },
    update: {},
    create: { slug: gerardyabut.slug },
  });

  if (site.settings === null || overwrite) {
    await prisma.site.update({
      where: { id: site.id },
      data: { settings: checkedSettings.data as object },
    });
    console.log("Settings: written.");
  } else {
    console.log("Settings: already set, kept.");
  }

  const projectIds: string[] = [];
  for (const project of projects) {
    const where = {
      siteId_collection_slug: {
        siteId: site.id,
        collection: projectsCollection.slug,
        slug: project.slug,
      },
    };
    const existing = await prisma.document.findUnique({ where });
    if (existing && !overwrite) {
      projectIds.push(existing.id);
      console.log(`Project "${project.slug}": exists, kept.`);
      continue;
    }
    const doc = await prisma.document.upsert({
      where,
      update: { data: project, status: "PUBLISHED" },
      create: {
        siteId: site.id,
        collection: projectsCollection.slug,
        slug: project.slug,
        status: "PUBLISHED",
        data: project,
        authorId: author.id,
      },
    });
    projectIds.push(doc.id);
    console.log(`Project "${project.slug}": written.`);
  }

  const existingHome = await prisma.page.findUnique({
    where: { siteId_slug: { siteId: site.id, slug: "home" } },
    select: { id: true },
  });
  if (existingHome && !overwrite) {
    console.log("Home page: exists, kept.");
  } else {
    const blocks = homeBlocks(projectIds).map((block) => ({
      key: assertValidBlock(block.key, block.data),
      data: block.data,
    }));
    await prisma.$transaction(async (tx) => {
      const page = await tx.page.upsert({
        where: { siteId_slug: { siteId: site.id, slug: "home" } },
        update: { status: "PUBLISHED" },
        create: {
          siteId: site.id,
          slug: "home",
          title: "Home",
          status: "PUBLISHED",
          authorId: author.id,
        },
      });
      await tx.block.deleteMany({ where: { pageId: page.id } });
      for (const [order, block] of blocks.entries()) {
        const config = blockConfigs[block.key];
        const component = await tx.component.upsert({
          where: { key: block.key },
          update: { name: config.name, description: config.description },
          create: {
            key: block.key,
            name: config.name,
            description: config.description,
          },
        });
        await tx.block.create({
          data: {
            pageId: page.id,
            componentId: component.id,
            order,
            data: block.data as object,
          },
        });
      }
    });
    console.log(`Home page: written with ${blocks.length} blocks.`);
  }

  // The same check the deploy runs: the import must leave it passing.
  const problems = await checkStoredContent();
  if (problems.length > 0) {
    fail(`stored content check failed:\n${JSON.stringify(problems, null, 2)}`);
  }
  console.log("Stored content matches the configs.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
