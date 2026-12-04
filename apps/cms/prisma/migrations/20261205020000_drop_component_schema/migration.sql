-- TYPED_CONFIG_PLAN §4, deploy B: nothing reads Component.schema since
-- phase 2 (block fields live in code), so the column goes.
ALTER TABLE "Component" DROP COLUMN "schema";
