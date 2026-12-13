import { renderToStaticMarkup } from "react-dom/server";
import { Drawing } from "./Editor";
import { get } from "./store";
import { build, dispose } from "./build";
import { validate } from "./model";
export async function download(ext: string) {
  let { plan, quality, show } = get(),
    m = validate(plan!),
    blob: Blob;
  if (ext === "png") {
    let canvas = document.querySelector("main canvas") as HTMLCanvasElement;
    if (!canvas)
      throw Error("Switch to 3D or Split before taking a screenshot.");
    blob = await new Promise<Blob>((ok, no) =>
      canvas.toBlob((b) =>
        b ? ok(b) : no(Error("Could not capture viewport")),
      ),
    );
  } else if (ext === "json" || ext === "archiform")
    blob = new Blob([JSON.stringify(m, null, 2)], { type: "application/json" });
  else if (ext === "svg")
    blob = new Blob([renderToStaticMarkup(<Drawing m={m} />)], {
      type: "image/svg+xml",
    });
  else {
    let scene = build(m, quality, show, "", false, false);
    try {
      scene.updateMatrixWorld(true);
      if (!scene.children.length) throw Error("Show layers before exporting.");
      if (ext === "obj") {
        let { OBJExporter } =
          await import("three/examples/jsm/exporters/OBJExporter.js");
        let text = new OBJExporter().parse(scene);
        if (!text.includes("v ")) throw Error("Empty model");
        blob = new Blob([text]);
      } else {
        let { GLTFExporter } =
          await import("three/examples/jsm/exporters/GLTFExporter.js");
        let data = await new GLTFExporter().parseAsync(scene, {
          binary: ext === "glb",
        });
        if (data instanceof ArrayBuffer) {
          if (new DataView(data).getUint32(0, true) !== 0x46546c67)
            throw Error("Invalid GLB");
          blob = new Blob([data]);
        } else {
          if (!data.meshes) throw Error("No geometry");
          blob = new Blob([JSON.stringify(data)]);
        }
      }
    } finally {
      dispose(scene);
    }
  }
  if (!blob.size) throw Error("Empty file");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = m.name + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
