-- docs/BLOCK_LIBRARIES_PLAN.md §2: each site's settings (the values for
-- its config's `settings` fields), and the permission to edit them.
ALTER TABLE "Site" ADD COLUMN "settings" JSONB;

-- By migration so production gets it on deploy (the seed only runs by
-- hand). Admin and editor: site details are content, unlike the domain
-- (sites:manage). On a fresh database the roles don't exist yet, so the
-- grant matches nothing and prisma/seed.ts adds it.
INSERT INTO "Permission" ("id", "key", "label", "group") VALUES
  (gen_random_uuid()::text, 'sites:settings', 'Edit site details', 'Sites')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON r."slug" IN ('admin', 'editor') AND p."key" = 'sites:settings'
ON CONFLICT DO NOTHING;
