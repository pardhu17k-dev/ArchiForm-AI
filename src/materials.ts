import * as T from "three";
export const finishes: Record<string, string> = {
  "Natural oak": "#d4af84",
  "Smoked oak": "#956744",
  Porcelain: "#dbd9ce",
  Marble: "#e7e5df",
  Concrete: "#aaaead",
  Brick: "#ae7157",
  Chalk: "#f6f4ea",
  Sage: "#a5b3a3",
  Slate: "#657383",
  Sand: "#d9c3a6",
};
export type Quality = "Balanced" | "Performance" | "Ultra";
export function texture(name: string, size: number) {
  let c = document.createElement("canvas");
  c.width = c.height = size;
  let g = c.getContext("2d")!;
  g.scale(size / 512, size / 512);
  let seed = 71,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = finishes[name];
  g.fillRect(0, 0, 512, 512);
  let wood = name.includes("oak"),
    brick = name === "Brick",
    h = wood ? 32 : brick ? 64 : 128,
    w = wood ? 256 : 128;
  if (name !== "Concrete")
    for (let y = 0; y < 512; y += h)
      for (
        let x = -((y / h) % 2) * (wood || brick ? w / 2 : 0);
        x < 512;
        x += w
      ) {
        g.fillStyle =
          rand() > 0.5 ? "rgba(255,250,230,.13)" : "rgba(62,36,15,.055)";
        g.fillRect(x, y, w, h);
        g.lineWidth = brick ? 4 : 1.25;
        g.strokeStyle = brick ? "#ccbdae" : "rgba(65,46,28,.28)";
        g.strokeRect(x, y, w, h);
        if (wood)
          for (let j = 0; j < 55; j++) {
            let v = y + rand() * h;
            g.beginPath();
            g.moveTo(x, v);
            g.bezierCurveTo(
              x + 95,
              v + rand() * 6 - 3,
              x + 170,
              v + rand() * 4 - 2,
              x + w,
              v,
            );
            g.strokeStyle = "rgba(78,39,13,.068)";
            g.lineWidth = rand() * 1.4;
            g.stroke();
          }
      }
  for (let j = 0; j < 28000; j++) {
    g.fillStyle = rand() > 0.5 ? "#ffffff22" : "#30211113";
    g.fillRect(rand() * 512, rand() * 512, 1, 1);
  }
  if (name === "Marble")
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      let y = rand() * 600;
      for (let x = 0; x < 512; x += 4) {
        y += rand() * 9 - 6;
        g.lineTo(x, y);
      }
      g.strokeStyle = "#88878c45";
      g.stroke();
    }
  let t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
