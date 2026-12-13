import {
  type Point,
  type Wall,
  type Room,
  area,
  dist,
  project,
  along,
  lengthOf,
  uid,
  bounds,
  inside,
} from "./model";
// Split at junctions for planar face traversal while retaining unsplit editable walls.
export function faces(walls: Wall[], old: Room[] = []) {
  const adj = new Map<Point, Point[]>(),
    nodes = new Map<string, Point>();
  function node(p: Point) {
    let key = p.map((n) => Math.round(n * 1000)).join();
    if (!nodes.has(key)) {
      nodes.set(key, p);
      adj.set(p, []);
    }
    return nodes.get(key)!;
  }
  function link(a: Point, b: Point) {
    if (a !== b && !adj.get(a)!.includes(b)) {
      adj.get(a)!.push(b);
      adj.get(b)!.push(a);
    }
  }
  let count = 0;
  for (let w of walls) {
    let pts = [node(w.a), node(w.b)],
      dx = w.b[0] - w.a[0],
      dy = w.b[1] - w.a[1];
    for (let v of walls) {
      if (v === w) continue;
      let ex = v.b[0] - v.a[0],
        ey = v.b[1] - v.a[1],
        det = dx * ey - dy * ex,
        x = v.a[0] - w.a[0],
        y = v.a[1] - w.a[1];
      if (Math.abs(det) < 1e-8) {
        for (let p of [v.a, v.b])
          if (dist(p, along(w, project(w, p))) < 0.0001) pts.push(node(p));
        continue;
      }
      let t = (x * ey - y * ex) / det,
        u = (x * dy - y * dx) / det;
      if (t >= -1e-6 && t <= 1.000001 && u >= -1e-6 && u <= 1.000001)
        pts.push(node([w.a[0] + t * dx, w.a[1] + t * dy]));
    }
    if ((count += pts.length) > 30000)
      throw Error("Too many intersections. Crop to one floor.");
    pts.sort((a, b) => dist(a, w.a) - dist(b, w.a));
    pts.slice(1).forEach((b, i) => link(pts[i], b));
  }
  for (let [a, list] of adj) {
    const theta = (p: Point) => Math.atan2(p[1] - a[1], p[0] - a[0]);
    list.sort((a, b) => theta(a) - theta(b));
  }
  let result: Room[] = [],
    seen = new Set<string>();
  for (let [start, list] of adj)
    for (let next of list) {
      let a = start,
        b = next,
        poly: Point[] = [];
      while (true) {
        let key = a + ">" + b;
        if (seen.has(key)) break;
        seen.add(key);
        poly.push(a);
        let ns = adj.get(b)!;
        let c = ns[(ns.indexOf(a) + ns.length - 1) % ns.length];
        a = b;
        b = c;
      }
      if (area(poly) < 0.32) continue;
      let prev = old.find(
        (r) =>
          !result.some((x) => x.id === r.id) && inside(bounds(poly).c, r.poly),
      );
      result.push(
        prev
          ? { ...prev, poly }
          : {
              id: uid(),
              name: "Room " + (result.length + 1),
              poly,
              finish: "Natural oak",
              source: "Assumed",
            },
      );
    }
  return result;
}
export function clean(input: Wall[], eps = 0.08) {
  let out: Wall[] = [];
  for (let w of input) {
    if (lengthOf(w) < 0.12) continue;
    for (let key of ["a", "b"] as const) {
      let p = w[key],
        best = eps;
      for (let v of input) {
        if (v === w) continue;
        let q = along(v, project(v, p)),
          d = dist(q, p);
        if (d < best) {
          best = d;
          w[key] = q;
        }
      }
    }
    if (
      lengthOf(w) > 0.12 &&
      !out.some(
        (v) =>
          dist(w.a, along(v, project(v, w.a))) < 0.025 &&
          dist(w.b, along(v, project(v, w.b))) < 0.025,
      )
    )
      out.push(w);
  }
  return out;
}
