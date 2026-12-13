import { it, expect } from "vitest";
import { check, reconstruct, dxf } from "./parse";
import { type Point, area, opening, fit, validate, lengthOf } from "./model";
import { pieces, build, dispose, layers } from "./build";
import { runs } from "./vision.worker";
import { item, collision, place } from "./furniture";
function house(divide = false) {
  let p: Point[] = [
    [0, 0],
    [8, 0],
    [8, 6],
    [0, 6],
  ];
  let segments = p.map((a, i) => ({ a, b: p[(i + 1) % 4] }));
  if (divide) segments.push({ a: [4, 0], b: [4, 6] });
  return reconstruct({ segments, scale: 1 }, "fixture.svg");
}
it("rejects malformed or unsupported files", () => {
  for (let f of [new File([], "x.png"), new File(["x"], "bad.exe")])
    expect(() => check(f)).toThrow();
  expect(() => dxf("invalid")).toThrow();
  expect(() => reconstruct({ segments: [] }, "bad")).toThrow();
});
it("extracts CAD lines", () => {
  let data = [
    "0",
    "SECTION",
    "2",
    "ENTITIES",
    "0",
    "LINE",
    "8",
    "Walls",
    "10",
    "1",
    "20",
    "3",
    "11",
    "9",
    "21",
    "3",
    "0",
    "ENDSEC",
    "0",
    "EOF",
  ].join("\n");
  expect(dxf(data).segments[0].b).toEqual([9, -3]);
});
it("detects cleaned raster wall thickness", () => {
  let data = new Uint8Array(10000);
  data.fill(255, 200, 600);
  expect(runs(data, 100, 100, false)[0].t).toBe(4);
});
it("splits T junctions into polygons and calibrates", () => {
  let m = house(true);
  expect(m.rooms.map((r) => area(r.poly))).toEqual([24, 24]);
  fit(m, 0.5);
  expect(area(m.rooms[1].poly)).toBe(6);
  expect(lengthOf(m.walls[0])).toBe(4);
});
it("leaves real gaps below headers and above sills", () => {
  let m = house(),
    w = m.walls[0];
  m.openings = [opening(w, 2, "Door"), opening(w, 5, "Window")];
  let parts = pieces(validate(m), w);
  expect(parts.filter((p) => p[2] === 0)).toHaveLength(4);
  expect(parts.some((p) => p[2] === 2.1)).toBeTruthy();
  m.openings[0].at = 5;
  expect(() => validate(m)).toThrow();
});
it("different drawings build distinct scene geometry at all quality levels", () => {
  for (let q of ["Performance", "Balanced", "Ultra"] as const) {
    let a = build(house(), q, layers, "", false, false),
      b = build(house(true), q, layers, "", false, false);
    expect(b.children.length - a.children.length).toBe(2);
    dispose(a);
    dispose(b);
  }
});
it("avoids furniture overlap and boundaries", () => {
  let m = house(),
    r = m.rooms[0],
    i = place(m, r, "Sofa")!;
  expect(i).toBeTruthy();
  expect(collision(m, item("Chair", i.p), r.poly)).toBeTruthy();
  expect(collision(m, item("Chair", [0, 0]), r.poly)).toBeTruthy();
});
