import { expect, test } from "@playwright/test";
test("investigator can trace a company to source records and export them", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Company name" })
    .fill("Bharti Airtel");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("link", { name: /BHARTI AIRTEL LIMITED/i }).click();
  await expect(
    page.getByRole("heading", { name: /BHARTI AIRTEL LIMITED/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Row \d+/ }).first(),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("Download CSV").click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  await page.getByRole("link", { name: "Connections", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Documented connections" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Timeline", exact: true }).click();
  await expect(page.getByText(/Recorded value in INR/)).toBeVisible();
});
test("mobile search, empty results, and source documentation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/search?q=zznonexistent");
  await expect(page.getByText("0 matching companies")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "Sources", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Source archive" }),
  ).toBeVisible();
});
