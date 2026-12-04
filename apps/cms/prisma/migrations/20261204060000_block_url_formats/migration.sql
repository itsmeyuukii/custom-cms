-- docs/URL_SAFETY_PLAN.md: add the URL formats to the seeded component
-- schemas in existing databases (the seed only creates components, and
-- isn't run on deploy). Each update applies only where its prop exists,
-- so a schema edited by hand isn't broken.

UPDATE "Component"
SET "schema" = jsonb_set("schema", '{properties,cards,items,properties,imageUrl,format}', '"image-url"'),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'card-grid'
  AND jsonb_typeof("schema" #> '{properties,cards,items,properties,imageUrl}') = 'object';

UPDATE "Component"
SET "schema" = jsonb_set("schema", '{properties,ctaHref,format}', '"link-url"'),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'hero'
  AND jsonb_typeof("schema" #> '{properties,ctaHref}') = 'object';
