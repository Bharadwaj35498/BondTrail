import { expect, test } from "@playwright/test";

test("drill from supplier ranking into award evidence and export", async ({
  page,
}) => {
  await page.goto("/procurement");
  await expect(
    page.getByRole("heading", { name: "Procurement explorer" }),
  ).toBeVisible();
  const buyer = page.locator('select[name="buyer"]');
  await buyer.selectOption({ index: 1 });
  await page.locator('select[name="compare"]').selectOption({ index: 2 });
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByRole("heading", { name: "Buyer comparison" }),
  ).toBeVisible();
  const topSupplier = page
    .getByRole("heading", { name: /Top suppliers by/ })
    .locator("..")
    .getByRole("link")
    .first();
  await topSupplier.click();
  await expect(page).toHaveURL(/supplier=/);
  await page
    .getByRole("table")
    .filter({
      has: page.getByRole("columnheader", { name: "Award and buyer" }),
    })
    .locator("tbody tr")
    .first()
    .getByRole("link")
    .first()
    .click();
  await expect(
    page
      .getByRole("complementary", { name: "Selected award" })
      .getByRole("link", { name: /Open source/ }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Export filtered awards/ }).click();
  expect((await download).suggestedFilename()).toBe("procurement-awards.csv");
});
