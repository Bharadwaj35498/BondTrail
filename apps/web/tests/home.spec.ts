import { test, expect } from "@playwright/test";
test("archive tour links to research tools on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const tour = page.getByRole("figure", { name: "Archive tour" });
  const link = tour.getByRole("link");
  await tour.getByLabel("Previous archive view").click();
  await expect(link).toHaveAttribute("href", "/investigations");
  for (const target of ["#tools", "/search", /view=timeline/, "/data"]) {
    await tour.getByLabel("Next archive view").click();
    await expect(link).toHaveAttribute("href", target);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(393);
  }
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Source archive" }),
  ).toBeVisible();
});
