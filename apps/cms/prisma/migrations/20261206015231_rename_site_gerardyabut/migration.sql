-- The my-portfolio site is now gerardyabut (src/sites/gerardyabut.site.ts).
-- Pages and documents reference the site by id, so renaming the slug
-- moves all of its content with it. No-op on a database that never had
-- the old row.
UPDATE "Site" SET "slug" = 'gerardyabut' WHERE "slug" = 'my-portfolio';
