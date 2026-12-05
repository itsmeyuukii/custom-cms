-- docs/MULTI_SITE_PLAN.md §4: the permission that gates a site's
-- settings (its domain), by migration so production gets it on deploy
-- (the seed only runs by hand). Admin only. On a fresh database the role
-- doesn't exist yet, so the grant matches nothing and prisma/seed.ts
-- adds it.

INSERT INTO "Permission" ("id", "key", "label", "group") VALUES
  (gen_random_uuid()::text, 'sites:manage', 'Manage site settings', 'Sites')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON r."slug" = 'admin' AND p."key" = 'sites:manage'
ON CONFLICT DO NOTHING;
