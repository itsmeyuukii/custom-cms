-- Multi-site (docs/MULTI_SITE_PLAN.md §2). Every existing Page and
-- Document was written for the one frontend that reads them,
-- apps/my-portfolio, so they all move to that site.

-- CreateTable
CREATE TABLE "Site" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "domain" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Site_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Site_slug_key" ON "Site"("slug");

-- The existing content's site. Its id only has to be unique; ensureSite
-- finds the row by slug.
INSERT INTO "Site" ("id", "slug", "updatedAt")
VALUES (gen_random_uuid()::text, 'my-portfolio', CURRENT_TIMESTAMP);

-- AlterTable: nullable, backfilled, then required.
ALTER TABLE "Page" ADD COLUMN "siteId" TEXT;
ALTER TABLE "Document" ADD COLUMN "siteId" TEXT;
UPDATE "Page" SET "siteId" = (SELECT "id" FROM "Site" WHERE "slug" = 'my-portfolio');
UPDATE "Document" SET "siteId" = (SELECT "id" FROM "Site" WHERE "slug" = 'my-portfolio');
ALTER TABLE "Page" ALTER COLUMN "siteId" SET NOT NULL;
ALTER TABLE "Document" ALTER COLUMN "siteId" SET NOT NULL;

-- Uniqueness and the list index become per site.
DROP INDEX "Page_slug_key";
DROP INDEX "Document_collection_slug_key";
DROP INDEX "Document_collection_status_idx";
CREATE UNIQUE INDEX "Page_siteId_slug_key" ON "Page"("siteId", "slug");
CREATE UNIQUE INDEX "Document_siteId_collection_slug_key" ON "Document"("siteId", "collection", "slug");
CREATE INDEX "Document_siteId_collection_status_idx" ON "Document"("siteId", "collection", "status");

-- AddForeignKey (no cascade: deleting a Site row must not delete content)
ALTER TABLE "Page" ADD CONSTRAINT "Page_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
