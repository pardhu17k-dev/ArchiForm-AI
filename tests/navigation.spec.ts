import { test, expect } from "@playwright/test";
test("orbit diagnostics and material edit", async ({ page }) => {
  await page.goto(process.env.STUDIO_URL || "/");
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByLabel("Rendering quality").selectOption("Balanced");
  await page.getByLabel("Flooring").selectOption("Marble");
  await expect(page.getByLabel("Flooring")).toHaveValue("Marble");
  await page.getByTitle("Undo").click();
  await expect(page.getByLabel("Flooring")).toHaveValue("Natural oak");
  await page.mouse.move(644, 425);
  await page.mouse.down();
  await page.mouse.move(869, 415, { steps: 36 });
  await page.mouse.up();
  await page.getByTitle("Settings").click();
  console.log(await page.getByRole("dialog").innerText());
  await expect(page.getByRole("dialog")).toContainText(
    "Performance diagnostics",
  );
  await page.getByTitle("Close").click();
  await page.getByTitle("New project").click();
  const image = await page.evaluate(() => {
    let c = document.createElement("canvas");
    c.width = 600;
    c.height = 500;
    let ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 600, 500);
    ctx.lineWidth = 8;
    ctx.strokeRect(35, 35, 530, 430);
    return c.toDataURL("image/jpeg").split(",")[1];
  });
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "one.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(image, "base64"),
    });
  await expect(page.locator(".preview polygon")).toHaveCount(1);
});
