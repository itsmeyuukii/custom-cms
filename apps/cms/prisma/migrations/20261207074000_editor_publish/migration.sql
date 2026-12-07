-- docs/ADMIN_UI_PLAN.md §5: publishing a page now needs pages:publish
-- (saving a draft needs pages:edit). Editors could publish before, through
-- the status buttons gated on pages:edit, so the Editor role gets
-- pages:publish to keep that. On a fresh database the role doesn't exist
-- yet, so this matches nothing and prisma/seed.ts grants it.

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON r."slug" = 'editor' AND p."key" = 'pages:publish'
ON CONFLICT DO NOTHING;
