import { expect, test } from "@playwright/test";

test("separate timeline tracks capture both event types in an investigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/company/5d7c1033a2b79a1f561ae8fb?view=timeline");
  const timeline = page.getByRole("region", { name: "Company event timeline" });
  await expect(
    timeline.getByRole("rowheader", { name: "Bond purchases" }),
  ).toBeVisible();
  await expect(
    timeline.getByRole("rowheader", { name: "Contract awards" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);

  const detail = page.getByRole("article", { name: "Selected timeline event" });
  for (const [index, track] of [
    "Bond purchases",
    "Contract awards",
  ].entries()) {
    await timeline
      .getByRole("button", { name: new RegExp("^" + track) })
      .first()
      .click();
    await expect(
      detail.getByRole("link", { name: /Open original source/ }),
    ).toHaveAttribute("href", /^https:/);
    await detail.getByText("Save to investigation", { exact: true }).click();
    if (index === 0)
      await detail.getByLabel("Folder name").fill("Company timeline");
    else
      await detail
        .locator("select")
        .selectOption({ label: "Company timeline" });
    await detail.getByRole("button", { name: "Save record" }).click();
    await expect(detail.getByRole("status")).toContainText(
      "Saved to Company timeline",
    );
  }
  await page.getByLabel("From", { exact: true }).fill("2099-01-01");
  await expect(page.getByRole("status")).toContainText("No events");
  await page.getByRole("button", { name: "Clear dates" }).click();
  await expect(timeline).toBeVisible();
  await page.goto("/investigations");
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Original source" })).toHaveCount(
    2,
  );
});
