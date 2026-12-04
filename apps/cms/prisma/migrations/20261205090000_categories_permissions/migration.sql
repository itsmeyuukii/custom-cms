-- docs/RELATIONSHIPS_PLAN.md §1: the categories collection's permissions,
-- by migration so production gets them on deploy (the seed only runs by
-- hand). Granted to the system roles the way posts:* are: Admin all
-- three, Editor create and edit. On a fresh database the roles don't
-- exist yet, so the grants match nothing and prisma/seed.ts adds them.

INSERT INTO "Permission" ("id", "key", "label", "group") VALUES
  (gen_random_uuid()::text, 'categories:create', 'Create categories', 'Categories'),
  (gen_random_uuid()::text, 'categories:edit', 'Edit categories', 'Categories'),
  (gen_random_uuid()::text, 'categories:delete', 'Delete categories', 'Categories')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON
  (r."slug" = 'admin' AND p."key" IN ('categories:create', 'categories:edit', 'categories:delete'))
  OR (r."slug" = 'editor' AND p."key" IN ('categories:create', 'categories:edit'))
ON CONFLICT DO NOTHING;
