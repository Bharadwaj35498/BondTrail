import { test, expect } from "@playwright/test";

test("wheel, keyboard, direct selection and dragging keep the tour and destinations in sync", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const tour = page.getByRole("figure", { name: "Archive tour" });
  const scene = tour.locator("canvas[data-ready]");
  await expect(tour).toHaveAttribute("data-index", "0");
  const search = page.getByLabel("Company name", { exact: true });
  await search.focus();
  await page.keyboard.press("ArrowRight");
  await expect(tour).toHaveAttribute("data-index", "0");
  await search.blur();
  await scene.hover();
  await page.mouse.wheel(0, 90);
  await expect(tour.getByRole("link")).toHaveAttribute("href", "/search");
  await page.keyboard.press("ArrowRight");
  await expect(tour.getByRole("link")).toHaveAttribute("href", /view=timeline/);
  await tour.getByLabel("Show Check the original sources").click();
  await expect(tour.getByRole("link")).toHaveAttribute("href", "/data");
  const r = (await scene.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.7, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.25, r.y + r.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(tour.getByRole("link")).toHaveAttribute(
    "href",
    "/investigations",
  );
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
test("the animated wheel can pause and resume on WebGL devices", async ({
  page,
}) => {
  await page.goto("/");
  test.skip(
    !(await page.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2"),
    )),
    "WebGL unavailable",
  );
  await page.getByLabel("Pause animation", { exact: true }).click();
  await page.getByLabel("Next archive view").click();
  await page.getByLabel("Play animation", { exact: true }).click();
  await expect(
    page.getByLabel("Pause animation", { exact: true }),
  ).toBeVisible();
});
