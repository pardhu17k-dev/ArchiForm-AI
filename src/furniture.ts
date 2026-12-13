import {
  type Plan,
  type Item,
  type Point,
  bounds,
  inside,
  along,
  uid,
  dist,
  project,
} from "./model";
export const catalog: Record<string, [number, number, string]> = {
  Bed: [1.85, 2.14, "#879eae"],
  Nightstand: [0.5, 0.52, "#ad8058"],
  Wardrobe: [1.8, 0.62, "#c7a580"],
  Sofa: [2.85, 1, "#899d91"],
  "Coffee table": [1.25, 0.68, "#ad7951"],
  "TV unit": [1.85, 0.45, "#855c41"],
  Cabinet: [1.4, 0.62, "#abc0b2"],
  Fridge: [0.77, 0.72, "#aab3b8"],
  Table: [1.68, 0.88, "#b58457"],
  Chair: [0.48, 0.5, "#889f92"],
  Toilet: [0.52, 0.7, "#ffffff"],
  Sink: [0.83, 0.5, "#f3f1ea"],
  Shower: [1, 1, "#a8c8cd"],
  Desk: [1.6, 0.75, "#b38b65"],
  Plant: [0.56, 0.56, "#477951"],
  Column: [0.32, 0.32, "#dbd6c9"],
  Stairs: [1, 3, "#bc956d"],
};
export function item(name: string, p: Point, r = 0): Item {
  let [w, d, color] = catalog[name];
  return { name, w, d, color, p, r, id: uid(), source: "Assumed" };
}
function half(i: Item) {
  let c = Math.abs(Math.cos(i.r)),
    s = Math.abs(Math.sin(i.r));
  return [(c * i.w + s * i.d) / 2, (s * i.w + c * i.d) / 2];
}
export function collision(m: Plan, i: Item, poly: Point[]) {
  let [x, y] = i.p,
    [a, b] = half(i);
  for (let u of [-a, a])
    for (let v of [-b, b]) if (!inside([x + u, y + v], poly)) return true;
  const near = ([u, v]: Point, r: number) =>
    Math.abs(u - x) < a + r && Math.abs(v - y) < b + r;
  return (
    m.items.some((j) => {
      let [w, d] = half(j);
      return (
        i.id !== j.id &&
        Math.abs(j.p[0] - x) < w + a + 0.025 &&
        Math.abs(j.p[1] - y) < d + b + 0.025
      );
    }) ||
    m.walls.some((w) => near(along(w, project(w, i.p)), w.t / 2 + 0.015)) ||
    m.openings.some(
      (o) =>
        o.kind === "Door" &&
        near(
          along(
            m.walls.find((w) => w.id === o.wall)!,
            o.at,
          ),
          Math.max(0.68, o.width / 2),
        ),
    )
  );
}
export function place(
  m: Plan,
  r: Plan["rooms"][number],
  name: string,
  u = 0.5,
  v = 0.5,
  rot = 0,
) {
  let { x, y, w, d } = bounds(r.poly),
    i = item(name, [0, 0], (rot * Math.PI) / 2),
    [a, b] = half(i);
  let target: Point = [x + u * w, y + v * d],
    best = Infinity,
    pos: Point | undefined;
  let step = Math.max(0.13, w / 65, d / 65);
  for (let px = x + a + 0.14; px <= x + w - a - 0.1; px += step)
    for (let py = y + b + 0.14; py <= y + d - b - 0.1; py += step) {
      i.p = [px, py];
      let score = dist(target, i.p);
      if (score < best && !collision(m, i, r.poly)) {
        best = score;
        pos = i.p;
      }
    }
  if (pos) {
    i.p = pos;
    m.items.push(i);
    return i;
  }
}
export function furnish(m: Plan) {
  for (let r of m.rooms) {
    let put = (n: string, u: number, v: number, a = 0) =>
      place(m, r, n, u, v, a);
    if (/bed/i.test(r.name)) {
      let bed = put("Bed", 0.45, 0.05);
      if (bed && !/master/i.test(r.name)) bed.color = "#cab395";
      put("Nightstand", 0.12, 0.04);
      put("Nightstand", 0.77, 0.04);
      put("Wardrobe", 0.5, 0.99);
      put("Plant", 0.03, 0.72);
    }
    if (/living|lounge/i.test(r.name)) {
      put("Sofa", 0.57, 0.23);
      put("Coffee table", 0.57, 0.53);
      put("TV unit", 0.57, 0.99);
      put("Chair", 0.87, 0.52, 1);
      put("Plant", 0.96, 0.08);
      put("Plant", 0.06, 0.91);
    }
    if (/kitchen/i.test(r.name)) {
      put("Cabinet", 0, 0);
      put("Cabinet", 0.54, 0);
      put("Fridge", 1, 0);
      put("Cabinet", 1, 0.52, 1);
    }
    if (/dining|kitchen/i.test(r.name)) {
      put("Table", 0.43, 0.58);
      for (let u of [0.32, 0.56])
        for (let v of [0.32, 0.85]) put("Chair", u, v, v > 0.5 ? 2 : 0);
    }
    if (/bath|wc/i.test(r.name)) {
      put("Shower", 0, 0);
      put("Toilet", 0.93, 0);
      put("Sink", 1, 0.68, 1);
    }
    if (/office|study/i.test(r.name)) {
      put("Desk", 0.5, 0);
      put("Chair", 0.5, 0.35, 2);
      put("Wardrobe", 0, 0.95);
      put("Plant", 0.95, 0);
    }
    if (/bath|kitchen/i.test(r.name)) r.finish = "Porcelain";
  }
}
