import { test, expect } from "@playwright/test";
test("quick search opens tools and company timelines", async ({ page }) => {
  await page.goto("/data");
  await page.keyboard.press("Control+k");
  const finder = page.getByRole("dialog");
  await expect(finder).toBeVisible();
  await finder.getByRole("searchbox").fill("Signal");
  await finder.getByRole("link", { name: "Signals" }).click();
  await expect(
    page.getByRole("heading", { name: "Timing signals" }),
  ).toBeVisible();
  await page.getByLabel("90 days", { exact: true }).check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/window=90/);
  await page.getByRole("button", { name: "Quick search" }).click();
  await finder.getByRole("searchbox").fill("Bharti Airtel");
  await finder.getByRole("searchbox").press("Enter");
  await page
    .getByRole("listitem")
    .filter({ hasText: "BHARTI AIRTEL LIMITED" })
    .getByText("Timeline →")
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "Company event timeline" }),
  ).toBeVisible();
});
test("mobile records fit the viewport and notes are searchable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of [
    "/data",
    "/procurement",
    "/company/5d7c1033a2b79a1f561ae8fb",
  ]) {
    await page.goto(route);
    await expect(page.locator("tbody").first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    expect(
      await page
        .locator(".scroll")
        .last()
        .evaluate((e) => e.scrollWidth - e.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  const save = page.locator(".evidence-save").first();
  await save.locator("summary").click();
  await save.getByLabel("Folder name").fill("Records");
  await save.getByRole("button", { name: "Save record" }).click();
  await expect(save.getByRole("status")).toContainText(/saved/i);
  await page.goto("/investigations");
  await page.getByLabel("Record notes").fill("Check publication");
  await page.getByLabel("Search notes and records").fill("missing");
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByLabel("Search notes and records").fill("publication");
  await expect(page.getByRole("article")).toHaveCount(1);
});
