import { getDocument, GlobalWorkerOptions, OPS } from "pdfjs-dist";
import url from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { raster, type Drawing } from "./parse";
import type { Point } from "./model";
GlobalWorkerOptions.workerSrc = url;
export async function pdf(
  f: File,
  ocr: boolean,
  status: (s: string) => void,
): Promise<Drawing> {
  let task = getDocument({
    data: await f.arrayBuffer(),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  try {
    let page = await (await task.promise).getPage(1),
      base = page.getViewport({ scale: 1 }),
      vp = page.getViewport({
        scale: 1450 / Math.max(base.width, base.height),
      });
    let list = await page.getOperatorList(),
      m = new DOMMatrix(vp.transform),
      stack: DOMMatrix[] = [],
      segments: Drawing["segments"] = [];
    for (let [i, op] of list.fnArray.entries()) {
      let args = list.argsArray[i];
      if (op === OPS.save) stack.push(m);
      if (op === OPS.restore) m = stack.pop() || m;
      if (op === OPS.transform) m = m.multiply(new DOMMatrix(args));
      if (op !== OPS.constructPath) continue;
      let path = args[1]?.[0],
        a: Point = [0, 0],
        start = a;
      if (!path) continue;
      for (let j = 0; j < path.length;) {
        let cmd = path[j++];
        if (cmd === 4) {
          segments.push({ a, b: start });
          a = start;
          continue;
        }
        if (cmd === 2) j += 4;
        if (cmd === 3) j += 2;
        let p = m.transformPoint({ x: path[j++], y: path[j++] }),
          b: Point = [p.x, p.y];
        if (cmd === 0) start = b;
        if (cmd === 1) segments.push({ a, b });
        a = b;
      }
    }
    if (segments.length >= 4 && segments.length <= 1200)
      return {
        segments,
        labels: (await page.getTextContent()).items.flatMap((v) => {
          if (!("str" in v)) return [];
          let [x, y] = vp.convertToViewportPoint(
            v.transform[4],
            v.transform[5],
          );
          return [{ text: v.str, p: [x, y] as Point }];
        }),
      };
    let canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvas, viewport: vp }).promise;
    return raster(canvas, ocr, status);
  } finally {
    await task.destroy();
  }
}
