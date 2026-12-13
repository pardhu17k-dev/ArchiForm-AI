import {
  type Plan,
  type Point,
  type Wall,
  wall,
  opening,
  uid,
  validate,
  dist,
  bounds,
  inside,
  lengthOf,
  project,
  along,
} from "./model";
import { faces, clean } from "./geometry";
import type { Segment } from "./vision.worker";
import { item } from "./furniture";
import DxfParser from "dxf-parser";
type Label = { p: Point; text: string };
export type Drawing = {
  segments: Segment[];
  labels?: Label[];
  scale?: number;
  raster?: boolean;
};
export function check(f: File) {
  if (
    !f.size ||
    f.size > 25 * 1024 ** 2 ||
    !/[.](png|jpe?g|svg|dxf|pdf|json|archiform)$/i.test(f.name)
  )
    throw Error("Choose a supported nonempty file up to 25 MB.");
}
export function dxf(text: string): Drawing {
  let doc = new DxfParser().parseSync(text);
  if (!doc) throw Error("Unreadable DXF");
  let segments: Segment[] = [],
    labels: Label[] = [];
  const point = (p: any): Point => [p.x, -p.y];
  for (let e of doc.entities as any[]) {
    if (e.type === "TEXT" && e.startPoint)
      labels.push({ text: e.text, p: point(e.startPoint) });
    if (!["LINE", "LWPOLYLINE", "POLYLINE"].includes(e.type)) continue;
    let pts = e.vertices.map(point);
    if (e.shape) pts.push(pts[0]);
    for (let i = 1; i < pts.length; i++)
      segments.push({
        a: pts[i - 1],
        b: pts[i],
        kind: /door/i.test(e.layer)
          ? "Door"
          : /window/i.test(e.layer)
            ? "Window"
            : undefined,
      });
  }
  return {
    segments,
    labels,
    scale: (
      { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1 } as Record<
        number,
        number
      >
    )[Number(doc.header?.$INSUNITS)],
  };
}
export function svg(text: string): Drawing {
  let root = new DOMParser().parseFromString(
    text,
    "image/svg+xml",
  ).documentElement;
  if (root.localName !== "svg") throw Error("Invalid SVG");
  let segments: Segment[] = [],
    labels: Label[] = [];
  for (let el of root.querySelectorAll(
    "line,rect,polyline,polygon,path,text",
  )) {
    if (el.closest("defs,clipPath,[data-ignore]")) continue;
    let matrix = new DOMMatrix();
    for (let v: Element | null = el; v; v = v.parentElement) {
      for (let t of Array.from(
        (v as SVGGraphicsElement).transform?.baseVal || [],
      ).reverse())
        matrix.preMultiplySelf(t.matrix);
    }
    function point([x, y]: Point): Point {
      let p = matrix.transformPoint({ x, y });
      return [p.x, p.y];
    }
    const val = (key: string) => parseFloat(el.getAttribute(key) || "0");
    let x = val("x"),
      y = val("y"),
      w = val("width"),
      h = val("height");
    const add = (a: Point, b: Point) =>
      segments.push({
        a: point(a),
        b: point(b),
        kind: el.closest("[data-kind]")?.getAttribute("data-kind") || undefined,
        t:
          parseFloat(
            el.closest("[stroke-width]")?.getAttribute("stroke-width") || "0",
          ) * Math.hypot(matrix.a, matrix.b),
      });
    if (el.localName === "text")
      labels.push({ p: point([x, y]), text: el.textContent || "" });
    if (el.localName === "line")
      add([val("x1"), val("y1")], [val("x2"), val("y2")]);
    if (el.localName === "rect" && w && h) {
      if (w > 8 * h || h > 8 * w) {
        if (w > h) add([x, y + h / 2], [x + w, y + h / 2]);
        else add([x + w / 2, y], [x + w / 2, y + h]);
        segments.at(-1)!.t = Math.min(w, h);
      } else if (
        el.hasAttribute("stroke") ||
        el.getAttribute("fill") === "none"
      ) {
        add([x, y], [x + w, y]);
        add([x + w, y], [x + w, y + h]);
        add([x + w, y + h], [x, y + h]);
        add([x, y + h], [x, y]);
      }
    }
    if (el.localName.startsWith("poly")) {
      let pts = Array.from(
        (el as SVGPolygonElement).points,
        (p) => [p.x, p.y] as Point,
      );
      if (el.localName === "polygon") pts.push(pts[0]);
      for (let i = 1; i < pts.length; i++) add(pts[i - 1], pts[i]);
    }
    if (el.localName === "path") {
      let tokens =
          el
            .getAttribute("d")
            ?.match(/[a-z]|[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) || [],
        cmd = "",
        i = 0,
        a: Point = [0, 0],
        start = a;
      while (i < tokens.length) {
        if (isNaN(+tokens[i])) cmd = tokens[i++];
        let c = cmd.toUpperCase(),
          rel = c !== cmd;
        if (c === "Z") {
          add(a, start);
          a = start;
          cmd = "";
          continue;
        }
        if (!["M", "L", "H", "V"].includes(c)) break;
        let b: Point = [
          c === "V" ? a[0] : +tokens[i++] + (rel ? a[0] : 0),
          c === "H" ? a[1] : +tokens[i++] + (rel ? a[1] : 0),
        ];
        if (c === "M") {
          start = b;
          cmd = rel ? "l" : "L";
        } else add(a, b);
        a = b;
      }
    }
  }
  return {
    segments,
    labels,
    scale: Number(root.getAttribute("data-metres")) || undefined,
  };
}
export function reconstruct(d: Drawing, file: string): Plan {
  if (!d.segments.length || d.segments.length > 1600)
    throw Error("No usable linework or too many segments. Try a cropped PNG.");
  let { x, y, w, d: depth } = bounds(d.segments.flatMap((s) => [s.a, s.b])),
    scale = d.scale || 11 / Math.max(w, depth);
  const point = ([u, v]: Point): Point => [(u - x) * scale, (v - y) * scale];
  let walls: Wall[] = [],
    holes: Segment[] = [];
  for (let s of d.segments) {
    let a = point(s.a),
      b = point(s.b);
    if (s.kind) {
      holes.push({ ...s, a, b });
      continue;
    }
    let t = (s.t || 0) * scale,
      known = t >= 0.055 && t <= 0.55;
    walls.push({
      ...wall(a, b, known ? t : 0.16, d.raster ? "Detected" : "Direct"),
      thicknessKnown: known,
    });
  }
  walls = clean(walls, d.raster ? 0.19 : 0.06);
  if (d.raster) {
    for (let i = 0; i < walls.length; i++) {
      let a = walls[i],
        vertical = Math.abs(a.a[0] - a.b[0]) < 0.05;
      let b = walls
        .filter(
          (v) =>
            v !== a &&
            Math.abs(v.a[+!vertical] - a.b[+!vertical]) < 0.08 &&
            Math.abs(v.b[+!vertical] - a.b[+!vertical]) < 0.08 &&
            v.a[+vertical] > a.b[+vertical],
        )
        .sort((v, u) => dist(a.b, v.a) - dist(a.b, u.a))[0];
      if (!b) continue;
      let gap = dist(b.a, a.b);
      if (gap > 2.25) continue;
      if (gap > 0.55)
        holes.push({ a: a.b, b: b.a, kind: gap < 1.16 ? "Door" : "Window" });
      a.b = b.b;
      walls.splice(walls.indexOf(b), 1);
      i = walls.indexOf(a) - 1;
    }
    walls = clean(walls, 0.2);
  }
  let rooms = faces(walls),
    labels = d.labels || [];
  for (let r of rooms) {
    let l = labels.find(
      (l) =>
        inside(point(l.p), r.poly) &&
        /[a-z]/i.test(l.text) &&
        l.text.length < 50,
    );
    if (l) {
      r.name = l.text;
      r.source = d.raster ? "Detected" : "Direct";
    } else {
      let b = bounds(r.poly);
      if (Math.max(b.w, b.d) > 3 * Math.min(b.w, b.d)) r.name = "Corridor";
    }
  }
  let m: Plan = {
    id: uid(),
    file,
    name: file.replace(/\.[^.]+$/, ""),
    scale,
    calibrated: !!d.scale,
    walls,
    rooms,
    items: [],
    openings: [],
    paint: "Chalk",
    provider: d.raster ? "OpenCV • WASM" : "Vector geometry",
    updated: Date.now(),
    labels: labels
      .map((l) => l.text)
      .join(" · ")
      .slice(0, 800),
    ms: 0,
  };
  for (let l of labels) {
    let match = l.text.trim().match(/^(column|stairs?|staircase)$/i);
    if (match) {
      let v = item(/^c/i.test(match[1]) ? "Column" : "Stairs", point(l.p));
      v.source = "Detected";
      m.items.push(v);
    }
  }
  for (let s of holes) {
    let w = walls.find((w) =>
      [s.a, s.b].every((p) => dist(p, along(w, project(w, p))) < 0.12),
    );
    if (w) {
      let o = opening(
        w,
        (project(w, s.a) + project(w, s.b)) / 2,
        s.kind === "Window" ? "Window" : "Door",
        dist(s.a, s.b),
        d.raster ? "Detected" : "Direct",
      );
      m.openings.push(o);
      try {
        validate(m);
      } catch {
        m.openings.pop();
      }
    }
  }
  return validate(m);
}
export async function raster(
  canvas: HTMLCanvasElement,
  ocr: boolean,
  status: (s: string) => void,
): Promise<Drawing> {
  status("Extracting walls with OpenCV");
  let data = canvas
    .getContext("2d")!
    .getImageData(0, 0, canvas.width, canvas.height);
  let worker = new Worker(new URL("./vision.worker.ts", import.meta.url), {
    type: "module",
  });
  let segments = await new Promise<Segment[]>((resolve, reject) => {
    let timer = setTimeout(
      () => reject(Error("Vision worker timed out")),
      60000,
    );
    worker.onmessage = (e) => {
      clearTimeout(timer);
      e.data.error ? reject(Error(e.data.error)) : resolve(e.data.segments);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      reject(Error(e.message || "Vision worker failed"));
    };
    worker.postMessage(data, [data.data.buffer]);
  }).finally(() => worker.terminate());
  let labels: Label[] = [];
  if (ocr) {
    status("Reading labels locally");
    let { createWorker } = await import("tesseract.js"),
      url = location.origin + "/ocr/";
    let reader = await createWorker("eng", 1, {
      workerPath: url + "worker.min.js",
      corePath: url + "tesseract-core-lstm.wasm.js",
      langPath: url,
      workerBlobURL: false,
    });
    try {
      await reader.setParameters({ tessedit_pageseg_mode: "11" as any });
      let result = await reader.recognize(canvas, {}, { blocks: true });
      for (let block of result.data.blocks || [])
        for (let para of block.paragraphs)
          for (let line of para.lines)
            labels.push({
              p: [line.bbox.x0, line.bbox.y0],
              text: line.text.trim(),
            });
    } finally {
      await reader.terminate();
    }
  }
  return { segments, raster: true, labels };
}
export async function read(f: File, ocr: boolean, status: (s: string) => void) {
  check(f);
  let start = performance.now(),
    ext = f.name.split(".").pop()!.toLowerCase();
  status("Reading " + f.name);
  if (["json", "archiform"].includes(ext)) {
    let m = validate(JSON.parse(await f.text()));
    m.id = uid();
    return m;
  }
  let drawing: Drawing;
  if (ext === "svg") drawing = svg(await f.text());
  else if (ext === "dxf") drawing = dxf(await f.text());
  else if (ext === "pdf")
    drawing = await (await import("./pdf")).pdf(f, ocr, status);
  else {
    let img = await createImageBitmap(f),
      c = document.createElement("canvas"),
      k = Math.min(1500 / Math.max(img.width, img.height), 2);
    c.width = img.width * k;
    c.height = img.height * k;
    let ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    drawing = await raster(c, ocr, status);
  }
  let m = reconstruct(drawing, f.name);
  m.ms = Math.round(performance.now() - start);
  return m;
}
