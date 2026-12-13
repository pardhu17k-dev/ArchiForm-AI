import type { Point } from "./model";
export type Segment = { a: Point; b: Point; t?: number; kind?: string };
type Run = { lo: number; hi: number; start: number; end: number };
export function runs(
  data: Uint8Array,
  w: number,
  h: number,
  vertical: boolean,
) {
  let len = vertical ? h : w,
    n = vertical ? w : h,
    min = Math.max(18, Math.max(w, h) * 0.048),
    bands: Run[] = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < len) {
      let start = x;
      while (x < len && data[vertical ? x * w + y : y * w + x]) x++;
      if (x - start >= min) {
        let match = bands.find(
          (r) =>
            r.hi === y - 1 &&
            Math.min(x, r.end) - Math.max(start, r.start) >
              0.7 * Math.max(x - start, r.end - r.start),
        );
        if (match) {
          match.hi = y;
          match.start = Math.min(start, match.start);
          match.end = Math.max(x, match.end);
        } else bands.push({ lo: y, hi: y, start, end: x });
      }
      x++;
    }
  }
  let out: Segment[] = [];
  let point = (x: number, y: number): Point => (vertical ? [y, x] : [x, y]);
  for (let r of bands.filter((r) => r.hi - r.lo < min)) {
    let y = (r.lo + r.hi) / 2;
    let prev = out.find(
      (s) =>
        Math.abs(s.a[vertical ? 0 : 1] - y) < min * 0.36 &&
        Math.abs(s.a[+vertical] - r.start) < min * 0.5 &&
        Math.abs(s.b[+vertical] - r.end) < min * 0.5,
    );
    if (prev) {
      let mid = (prev.a[vertical ? 0 : 1] + y) / 2;
      prev.t = r.hi - prev.a[vertical ? 0 : 1] + 1;
      prev.a = point(r.start, mid);
      prev.b = point(r.end, mid);
    } else
      out.push({
        a: point(r.start, y),
        b: point(r.end, y),
        t: r.hi - r.lo + 1,
      });
  }
  // Deskewing produces narrow, partial runs at the edges of a long stroke.
  let axis = +vertical,
    normal = 1 - axis;
  return out.filter(
    (s) =>
      !out.some(
        (v) =>
          v !== s &&
          (v.t || 1) > 2 * (s.t || 1) &&
          Math.abs(s.a[normal] - v.a[normal]) <= (v.t || 1) / 2 + min * 0.16 &&
          v.a[axis] <= s.a[axis] + min * 0.2 &&
          v.b[axis] >= s.b[axis] - min * 0.2,
      ),
  );
}
if (typeof self !== "undefined" && typeof document === "undefined")
  self.onmessage = async ({ data }) => {
    try {
      const lib: any = (await import("./cv")).runtime.cv;
      const { cv } = await new Promise<{ cv: any }>((resolve) =>
        lib.Mat
          ? resolve({ cv: lib })
          : lib.then((v: any) => resolve({ cv: v })),
      );
      let src = cv.matFromImageData(data),
        gray = new cv.Mat(),
        mask = new cv.Mat(),
        lines = new cv.Mat();
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      cv.medianBlur(gray, gray, 3);
      cv.adaptiveThreshold(
        gray,
        mask,
        255,
        cv.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv.THRESH_BINARY_INV,
        51,
        9,
      );
      let w = mask.cols,
        h = mask.rows;
      cv.HoughLinesP(
        mask,
        lines,
        1,
        Math.PI / 360,
        50,
        Math.max(w, h) * 0.14,
        8,
      );
      let angles: number[] = [];
      for (let i = 0; i < lines.rows; i++) {
        let [x, y, u, v] = lines.data32S.slice(i * 4, i * 4 + 4);
        let a = (Math.atan2(v - y, u - x) * 180) / Math.PI;
        angles.push(a - 90 * Math.round(a / 90));
      }
      let skew =
        angles.sort((a, b) => a - b)[Math.floor(angles.length / 2)] || 0;
      if (Math.abs(skew) > 0.8 && Math.abs(skew) < 16) {
        let matrix = cv.getRotationMatrix2D(
          new cv.Point(w / 2, h / 2),
          skew,
          1,
        );
        cv.warpAffine(mask, mask, matrix, new cv.Size(w, h), cv.INTER_NEAREST);
        matrix.delete();
      }
      let contours = new cv.MatVector(),
        hier = new cv.Mat();
      cv.findContours(
        mask,
        contours,
        hier,
        cv.RETR_LIST,
        cv.CHAIN_APPROX_SIMPLE,
      );
      if (!contours.size()) throw Error("No contours found");
      let segments = [
        ...runs(mask.data, w, h, false),
        ...runs(mask.data, w, h, true),
      ];
      for (let mat of [src, gray, mask, lines, contours, hier]) mat.delete();
      self.postMessage({ segments });
    } catch (e) {
      self.postMessage({ error: String(e) });
    }
  };
