import { test, expect } from "@playwright/test";
test("edit 2D plan and review changes in 3D", async ({ page: p }) => {
  await p.goto("/");
  await p.getByText("2D Plan").click();
  await p.getByTitle("Draw wall").click();
  let pane = p.locator("main .plan");
  await pane.click({ position: { x: 120, y: 70 } });
  await pane.click({ position: { x: 235, y: 70 } });
  await expect(p.locator("main line")).toHaveCount(20);
  await p.getByTitle("Undo").click();
  await expect(p.locator("main line")).toHaveCount(19);
  await p.getByTitle("Redo").click();
  await expect(p.locator("main line")).toHaveCount(20);
  await p.getByText("3D View").click();
  await p.getByLabel("Camera").selectOption("Walk");
  await p.keyboard.press("w");
  await p.getByText("Exit walk").click();
  await expect(p.locator("canvas")).toBeVisible();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "qa-mobile.png" });
});
test("PDF paths are read as vectors", async ({ page: p }) => {
  await p.goto("/");

  let stream = "10 10 m 300 10 l 300 300 l 10 300 l h S";
  let data = "%PDF-1.4\n",
    offsets: number[] = [];
  for (let v of [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 320] /Resources << >> /Contents 4 0 R >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ]) {
    offsets.push(data.length);
    data += offsets.length + " 0 obj\n" + v + "\nendobj\n";
  }
  let xref = data.length;
  data +=
    "xref\n0 5\n0000000000 65535 f \n" +
    offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("") +
    "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" +
    xref +
    "\n%%EOF";
  await p.getByTitle("New project").click();
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "one.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(data),
    });
  await expect(p.locator(".details")).toContainText("Vector geometry");
  await expect(p.locator(".preview polygon")).toHaveCount(1);
});
