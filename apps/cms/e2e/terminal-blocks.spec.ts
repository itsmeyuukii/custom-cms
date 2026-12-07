import { expect, test } from "@playwright/test";
import { loginAndWait } from "./fixtures";

// docs/TERMINAL_BLOCKS_PLAN.md: the terminal library's blocks are offered
// on the portfolio site, edited as forms, and rendered once published.
test("editor builds a page from terminal blocks and publishes it", async ({
  page,
}) => {
  const slug = `e2e-terminal-${Date.now()}`;
  await loginAndWait(page, "editor");
  await page.goto("/admin/sites/gerardyabut/pages/new");
  await page.getByLabel("Title").fill(`E2E ${slug}`);
  await page.getByLabel("Slug").fill(slug);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page).toHaveURL(
    /\/admin\/sites\/gerardyabut\/pages\/(?!new$)[^/]+$/,
  );

  const addBlock = async (name: string) => {
    await page.getByRole("button", { name: "Add block" }).click();
    await page.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click();
  };

  await addBlock("Profile");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Ada");
  await page.getByRole("button", { name: "Add Facts" }).click();
  await page.getByRole("textbox", { name: "Key", exact: true }).fill("status");
  await page
    .getByRole("textbox", { name: "Value", exact: true })
    .fill("shipping");

  await addBlock("Stats grid");
  await page.getByRole("button", { name: "Add Stats" }).click();
  await page.getByPlaceholder("6+").fill("12");
  await page.getByPlaceholder("Years").fill("Launches");

  await page.getByRole("button", { name: "Publish changes" }).click();
  await expect(page.getByText("Published.", { exact: true })).toBeVisible();

  const api = await page.request.get(`/api/v1/sites/gerardyabut/pages/${slug}`);
  const blocks: { component: { key: string } }[] = (await api.json()).data
    .blocks;
  expect(blocks.map((block) => block.component.key)).toEqual([
    "terminal-profile",
    "terminal-stats",
  ]);

  await page.goto(`/sites/gerardyabut/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ada");
  await expect(page.getByText("shipping")).toBeVisible();
  await expect(page.getByText("Launches")).toBeVisible();
  await expect(page.locator("section.terminal")).toHaveCount(2);
});
