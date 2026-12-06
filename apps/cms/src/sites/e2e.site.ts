import { coreKeys } from "@custom-cms/blocks-core";
import { defineSite } from "./define";

// A second site for the e2e tests only (e2e/sites.spec.ts): registered
// when the server runs with CMS_E2E_SITE=1, which playwright.config.ts
// sets. Posts but no categories, so "a collection the site lacks" has a
// real case, core blocks only, and a small settings list for the site
// details form.
export const e2eSite = defineSite({
  slug: "e2e-site",
  name: "E2E Site",
  collections: ["posts"],
  // Core blocks only: a site gets only the libraries it lists.
  blocks: coreKeys,
  settings: [
    { name: "name", type: "text", required: true },
    { name: "email", type: "text" },
  ],
});
