export type Point = [number, number];
export type Origin = "Direct" | "Detected" | "Confirmed" | "Assumed";
export type Wall = {
  id: string;
  a: Point;
  b: Point;
  t: number;
  h: number;
  source: Origin;
  confidence: number;
  finish?: string;
  thicknessKnown?: boolean;
};
export type Opening = {
  id: string;
  wall: string;
  at: number;
  width: number;
  height: number;
  sill: number;
  kind: "Door" | "Window";
  source: Origin;
  confidence: number;
};
export type Room = {
  id: string;
  name: string;
  poly: Point[];
  finish: string;
  source: Origin;
};
export type Item = {
  id: string;
  name: string;
  p: Point;
  w: number;
  d: number;
  r: number;
  color: string;
  source: Origin;
};
export type Plan = {
  id: string;
  name: string;
  file: string;
  provider: string;
  scale: number;
  calibrated: boolean;
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  items: Item[];
  labels: string;
  ms: number;
  updated: number;
  preview?: string;
  paint: string;
};
export const uid = () => crypto.randomUUID();
export const dist = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lengthOf = (w: Wall) => dist(w.a, w.b);
export const angle = (w: Wall) => Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
export function along(w: Wall, t: number): Point {
  return [w.a[0] + t * Math.cos(angle(w)), w.a[1] + t * Math.sin(angle(w))];
}
export function project(w: Wall, p: Point) {
  return Math.min(
    lengthOf(w),
    Math.max(
      0,
      (p[0] - w.a[0]) * Math.cos(angle(w)) +
        (p[1] - w.a[1]) * Math.sin(angle(w)),
    ),
  );
}
export function bounds(ps: Point[]) {
  let x = Math.min(...ps.map((p) => p[0])),
    y = Math.min(...ps.map((p) => p[1])),
    w = Math.max(...ps.map((p) => p[0])) - x,
    d = Math.max(...ps.map((p) => p[1])) - y;
  return { x, y, w, d, c: [x + w / 2, y + d / 2] as Point };
}
export const extent = (m: Plan) => bounds(m.walls.flatMap((w) => [w.a, w.b]));
export const area = (p: Point[]) =>
  p.reduce((s, [x, y], i) => {
    let b = p[(i + 1) % p.length];
    return s + (x * b[1] - y * b[0]) / 2;
  }, 0);
export function inside([x, y]: Point, p: Point[]) {
  let yes = false;
  p.forEach(([a, b], i) => {
    let [c, d] = p[(i + 1) % p.length];
    if (b > y != d > y && x < ((c - a) * (y - b)) / (d - b) + a) yes = !yes;
  });
  return yes;
}
export function wall(
  a: Point,
  b: Point,
  t = 0.16,
  source: Origin = "Confirmed",
): Wall {
  return {
    id: uid(),
    a,
    b,
    t,
    h: 2.8,
    source,
    confidence: source === "Detected" ? 0.68 : 1,
  };
}
export function opening(
  w: Wall,
  at: number,
  kind: Opening["kind"],
  width = kind === "Door" ? 0.9 : 1.5,
  source: Origin = "Confirmed",
): Opening {
  return {
    id: uid(),
    wall: w.id,
    at,
    width,
    height: kind === "Door" ? 2.1 : 1.35,
    sill: kind === "Door" ? 0 : 0.85,
    kind,
    source,
    confidence: source === "Detected" ? 0.51 : 1,
  };
}
export function fit(m: Plan, k: number) {
  if (!Number.isFinite(k) || k <= 0) throw Error("Invalid distance");
  const scale = ([x, y]: Point): Point => [x * k, y * k];
  m.scale *= k;
  m.calibrated = true;
  for (let w of m.walls) {
    w.a = scale(w.a);
    w.b = scale(w.b);
    if (w.thicknessKnown) w.t *= k;
  }
  for (let r of m.rooms) r.poly = r.poly.map(scale);
  for (let o of m.openings) {
    o.at *= k;
    o.width *= k;
  }
  for (let i of m.items) i.p = scale(i.p);
}
export function validate(m: Plan) {
  if (
    !m ||
    typeof m.name !== "string" ||
    !m.name.trim() ||
    typeof m.file !== "string" ||
    typeof m.provider !== "string" ||
    typeof m.labels !== "string" ||
    !(m.scale > 0) ||
    !Number.isFinite(m.scale) ||
    !Array.isArray(m.walls) ||
    m.items?.length > 600 ||
    m.rooms?.length > 800 ||
    m.openings?.length > 1600
  )
    throw Error("Invalid project header or project too complex.");
  const validPoint = (p: Point) =>
    Array.isArray(p) &&
    p.length === 2 &&
    p.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6);
  const paint = (v: string) =>
    typeof v === "string" &&
    /^(Natural oak|Smoked oak|Chalk|Concrete|Marble|Porcelain|Brick|Slate|Sage|Sand)$/.test(
      v,
    );
  if (!paint(m.paint)) throw Error("Unknown wall finish.");
  if (
    !m.walls.length ||
    m.walls.length > 800 ||
    !Array.isArray(m.rooms) ||
    !Array.isArray(m.items) ||
    !Array.isArray(m.openings)
  )
    throw Error("Expected 1–800 wall segments and valid plan data.");
  const positive = (v: number) => Number.isFinite(v) && v > 0 && v <= 10000;
  let all = [...m.walls, ...m.rooms, ...m.openings, ...m.items];
  if (
    new Set(all.map((o) => o.id)).size !== all.length ||
    all.some(
      (o) =>
        typeof o.id !== "string" ||
        !o.id ||
        !["Direct", "Detected", "Confirmed", "Assumed"].includes(o.source),
    )
  )
    throw Error("Invalid object metadata.");
  for (const w of m.walls)
    if (
      !validPoint(w.a) ||
      !validPoint(w.b) ||
      (w.finish && !paint(w.finish)) ||
      !positive(lengthOf(w)) ||
      !positive(w.h) ||
      !positive(w.t) ||
      ![...w.a, ...w.b].every(Number.isFinite)
    )
      throw Error("Check wall dimensions.");
  for (const o of m.openings) {
    let w = m.walls.find((w) => w.id === o.wall);
    if (
      !["Door", "Window"].includes(o.kind) ||
      !w ||
      !positive(o.width) ||
      !positive(o.height) ||
      !Number.isFinite(o.at + o.sill) ||
      o.sill < 0 ||
      o.height + o.sill > w.h + 0.001 ||
      o.at - o.width / 2 < -0.001 ||
      o.at + o.width / 2 > lengthOf(w) + 0.001 ||
      m.openings.some(
        (v) =>
          v.wall === o.wall &&
          v !== o &&
          Math.abs(o.at - v.at) < (o.width + v.width) / 2 - 0.001,
      )
    )
      throw Error("Opening must fit inside its wall without overlaps.");
  }
  for (let i of m.items)
    if (
      !validPoint(i.p) ||
      typeof i.name !== "string" ||
      typeof i.color !== "string" ||
      !/^#[a-f0-9]{6}$/i.test(i.color) ||
      !positive(i.w) ||
      !positive(i.d) ||
      !i.p.every(Number.isFinite) ||
      !Number.isFinite(i.r)
    )
      throw Error("Invalid furniture dimensions.");
  for (let r of m.rooms)
    if (
      !Array.isArray(r.poly) ||
      r.poly.length > 3000 ||
      !r.poly.every(validPoint) ||
      !paint(r.finish) ||
      !positive(area(r.poly)) ||
      typeof r.name !== "string"
    )
      throw Error("Invalid room boundary.");
  return m;
}
