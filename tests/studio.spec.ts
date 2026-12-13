import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
async function start(p: Page) {
  p.on("pageerror", (e) => console.log(e.message.slice(0, 300)));
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 200));
  });
  await p.goto("/");
  await expect(p.locator(".title")).toHaveText("Willow Residence");
  await expect(p.locator("canvas")).toBeVisible();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
}
test("project, view, geometry and offline exports", async ({
  page: p,
  context,
}) => {
  await start(p);
  await p.waitForTimeout(1600);
  await p.screenshot({ path: "qa.png" });
  await p.getByTitle("Settings").click();
  console.log(await p.getByRole("dialog").innerText());
  await p.getByTitle("Close").click();
  await p.getByLabel("Rendering quality").selectOption("Performance");
  await p.getByText("Split", { exact: true }).click();
  await expect(p.locator("main polygon")).toHaveCount(5);
  await p.getByTitle("New project").click();
  await p.locator("input[type=file]").setInputFiles("public/Loft.svg");
  await expect(p.getByText(/2 rooms · 0 openings/)).toBeVisible();
  await p.getByText("Open in studio").click();
  await expect(p.locator(".title")).toHaveText("Loft");
  await p.getByText("2D Plan").click();
  await expect(p.locator("main polygon")).toHaveCount(2);
  await p.getByTitle("Save", { exact: true }).click();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator(".title")).toHaveText("Loft");
  for (let k of ["GLB", "glTF", "JSON", "SVG", "PNG", "OBJ", "Archiform"]) {
    await p.getByTitle("Export", { exact: true }).click();
    let pending = p.waitForEvent("download", { timeout: 20000 });
    await p.locator(".export").filter({ hasText: k }).first().click();
    let bytes = readFileSync(await (await pending).path());
    expect(bytes.length).toBeGreaterThan(100);
    if (k === "GLB") {
      expect(bytes.toString("ascii", 0, 4)).toBe("glTF");
      expect(
        JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)))
          .meshes.length,
      ).toBeGreaterThan(3);
    }
    if (k === "glTF")
      expect(JSON.parse(bytes.toString()).meshes.length).toBeGreaterThan(3);
  }
});
test("offline raster + OCR and bad file", async ({ page: p, context }) => {
  await start(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  let src = await p.evaluate(() => {
    let c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    let g = c.getContext("2d")!;
    g.fillStyle = "white";
    g.fillRect(0, 0, 800, 600);
    g.lineWidth = 10;
    g.strokeRect(40, 40, 720, 520);
    g.fillStyle = "black";
    g.fillRect(355, 40, 10, 520);
    g.font = "28px Arial";
    g.fillText("Office", 125, 255);
    return c.toDataURL().split(",")[1];
  });
  await p.getByTitle("New project").click();
  let input = p.locator("input[type=file]");
  await input.setInputFiles({
    name: "bad.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("broken"),
  });
  await expect(p.locator(".error")).toBeVisible();
  await p.getByText("Read English", { exact: false }).click();
  await input.setInputFiles({
    name: "scan.png",
    mimeType: "image/png",
    buffer: Buffer.from(src, "base64"),
  });
  await p.locator(".preview,.error").first().waitFor({ timeout: 65000 });
  console.log(await p.getByRole("dialog").innerText());
  await expect(p.locator(".preview line")).toHaveCount(5);
  await expect(p.locator(".details")).toContainText("Office");
  expect(await p.locator(".preview polygon").count()).toBe(2);
});
