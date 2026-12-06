-- docs/BLOCK_LIBRARIES_PLAN.md §4: the projects collection's permissions,
-- by migration so production gets them on deploy (the seed only runs by
-- hand). Granted the way categories:* are: Admin all three, Editor create
-- and edit. On a fresh database the roles don't exist yet, so the grants
-- match nothing and prisma/seed.ts adds them.

INSERT INTO "Permission" ("id", "key", "label", "group") VALUES
  (gen_random_uuid()::text, 'projects:create', 'Create projects', 'Projects'),
  (gen_random_uuid()::text, 'projects:edit', 'Edit projects', 'Projects'),
  (gen_random_uuid()::text, 'projects:delete', 'Delete projects', 'Projects')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON
  (r."slug" = 'admin' AND p."key" IN ('projects:create', 'projects:edit', 'projects:delete'))
  OR (r."slug" = 'editor' AND p."key" IN ('projects:create', 'projects:edit'))
ON CONFLICT DO NOTHING;
