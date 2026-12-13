import { useState, useEffect } from "react";
import {
  X,
  Copy,
  Trash2,
  UploadCloud,
  Plus,
  Download,
  ArrowRight,
  Pencil,
  FileBox,
  ScanLine,
  Check,
} from "lucide-react";
import {
  useStudio,
  get,
  set,
  open,
  edit,
  say,
  projects,
  tool,
  select,
} from "./store";
import { type Plan, uid, area } from "./model";
import { read } from "./parse";
import { furnish } from "./furniture";
import { Drawing } from "./Editor";
import { Library, NumberField, total } from "./panels";
import { metrics } from "./Viewport";
export async function sample(name = "Willow") {
  let r = await fetch("/" + name + ".svg");
  if (!r.ok) throw Error("Sample unavailable");
  let m = await read(
    new File([await r.blob()], name + ".svg"),
    false,
    () => {},
  );
  m.name = name === "Willow" ? "Willow Residence" : "Garden Loft";
  furnish(m);
  return m;
}
const modal = (modal: string) => set({ modal });
function Upload() {
  let [auto, setAuto] = useState(true),
    [ocr, setOCR] = useState(false),
    [preview, show] = useState<Plan>(),
    [error, fail] = useState("");
  async function upload(f?: File) {
    if (!f) return;
    try {
      fail("");
      show(undefined);
      let m = await read(f, ocr, (busy) => set({ busy }));
      if (auto && !/\.(archiform|json)$/i.test(f.name)) furnish(m);
      show(m);
    } catch (e) {
      fail("Could not read this drawing. " + (e as Error).message);
    } finally {
      set({ busy: "" });
    }
  }
  return preview ? (
    <>
      <div className="preview">
        <Drawing m={preview} />
      </div>
      <input
        aria-label="Project name"
        className="text"
        value={preview.name}
        onChange={(e) => show({ ...preview, name: e.target.value })}
      />
      <Details m={preview} />
      <div className="flex justify-between">
        <button onClick={() => show(undefined)}>Choose another</button>
        <button
          className="primary"
          disabled={!preview.name}
          onClick={() => open(preview)}
        >
          Open in studio
          <ArrowRight />
        </button>
      </div>
    </>
  ) : (
    <>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        <b>Drop a floor plan or browse</b>
        <p>PNG, JPG, PDF, SVG, DXF or project file · 25 MB max</p>
        <input
          hidden
          type="file"
          accept=".png,.jpg,.jpeg,.pdf,.svg,.dxf,.json,.archiform"
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p className="error">{error}</p>}
      <label className="row">
        <input type="checkbox" checked={auto} onChange={() => setAuto(!auto)} />
        Furnish recognised rooms
      </label>
      <label className="row">
        <input type="checkbox" checked={ocr} onChange={() => setOCR(!ocr)} />
        Read English labels and dimensions on scans
      </label>
      <p>
        Processed on this device. Use one floor per file. PDF imports the first
        page.
      </p>
      <div className="caption">Sample plans</div>
      {["Willow", "Loft"].map((n) => (
        <button
          key={n}
          className="outline"
          onClick={async () => {
            let m = await sample(n);
            if (!auto) m.items = [];
            show(m);
          }}
        >
          <FileBox />
          {n}.svg
        </button>
      ))}
    </>
  );
}
function Details({ m }: { m: Plan }) {
  return (
    <div className="details">
      <b>
        {m.walls.length} walls · {m.rooms.length} rooms · {m.openings.length}{" "}
        openings
      </b>
      <p>
        {m.file} · {m.provider} · {m.ms} ms
      </p>
      {!m.rooms.length && (
        <p className="error">
          No closed rooms. Join wall endpoints in 2D to generate floors.
        </p>
      )}
      <p>
        {m.calibrated
          ? "Scale supplied or calibrated"
          : "Assumed scale • calibrate two points in 2D"}
        . Wall height defaults to 2.8 m and unspecified thickness to 0.16 m.
        Opening heights, finishes, roof and furnishings are assumptions.
      </p>
      {m.labels && <p>Labels · {m.labels}</p>}
      {[...m.walls, ...m.openings]
        .filter((a) => a.source === "Detected")
        .map((a, i) => (
          <button
            className="outline"
            key={a.id}
            disabled={m.id !== get().plan?.id}
            onClick={() => {
              modal("");
              select(a.id);
            }}
          >
            {"kind" in a ? a.kind : "Wall"} {i + 1} ·{" "}
            {Math.round(a.confidence * 100)}%
          </button>
        ))}
      <p>
        Review detected geometry and dimensions. Confidence values are
        heuristic. For visualisation only.
      </p>
    </div>
  );
}
function Dashboard() {
  let [list, load] = useState<Plan[]>([]);
  const refresh = () =>
    projects.orderBy("updated").reverse().toArray().then(load);
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <>
      <button className="primary" onClick={() => modal("New project")}>
        <Plus />
        New project
      </button>
      <div className="caption">Recent projects</div>
      {list.map((m) => (
        <div key={m.id} className="project">
          <button onClick={() => open(m)}>
            <Drawing m={m} />
            <div>
              <b>{m.name}</b>
              <p>{new Date(m.updated).toLocaleString()}</p>
            </div>
          </button>
          <button
            title="Rename"
            onClick={async () => {
              let name = prompt("Project name", m.name)?.trim();
              if (name) {
                if (m.id === get().plan?.id) edit((p) => (p.name = name));
                else await projects.update(m.id, { name });
                await refresh();
              }
            }}
          >
            <Pencil />
          </button>
          <button
            title="Duplicate"
            onClick={async () => {
              await projects.put({
                ...m,
                id: uid(),
                name: m.name + " copy",
                updated: Date.now(),
              });
              refresh();
            }}
          >
            <Copy />
          </button>
          <button
            title="Delete"
            onClick={async () => {
              if (confirm("Delete " + m.name + " from this device?")) {
                await projects.delete(m.id);
                if (m.id === get().plan?.id)
                  open(
                    (await projects.orderBy("updated").last()) ||
                      (await sample()),
                  );
                else refresh();
              }
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
function Settings() {
  let { plan, quality, eye, speed } = useStudio(),
    [, tick] = useState(0);
  useEffect(() => {
    let t = setInterval(() => tick((n) => n + 1), 800);
    return () => clearInterval(t);
  }, []);
  let memory = (performance as any).memory;
  return (
    <>
      <h4>Walkthrough</h4>
      <div className="fields">
        <NumberField
          label="Eye height"
          v={eye}
          change={(n) => set({ eye: Math.max(0.3, n) })}
        />
        <NumberField
          label="Speed"
          unit="m/s"
          v={speed}
          change={(n) => set({ speed: Math.max(0.1, n) })}
        />
      </div>
      <p>Choose a room, switch to Walk, drag to look and use WASD.</p>
      <h4>Performance diagnostics</h4>
      {Object.entries({
        Quality: quality,
        Recognition: plan?.provider,
        Processing: plan?.ms + " ms",
        "Last active FPS": metrics.fps || "Orbit to sample",
        "Frame time": metrics.ms ? metrics.ms + " ms" : "—",
        Triangles: metrics.triangles,
        "Draw calls": metrics.calls,
        Textures: metrics.textures,
        "JS heap": memory
          ? Math.round(memory.usedJSHeapSize / 1048576) + " MB"
          : "Unavailable",
      }).map(([k, v]) => (
        <div className="row" key={k}>
          {k}
          <em>{v}</em>
        </div>
      ))}
    </>
  );
}
export function Dialogs() {
  let { modal: title, busy, plan } = useStudio();
  if (!title && !busy) return null;
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) modal("");
      }}
    >
      <div className="dialog" role="dialog">
        <h3>
          {busy ? "Processing locally" : title}
          {!busy && (
            <button title="Close" onClick={() => modal("")}>
              <X />
            </button>
          )}
        </h3>
        <div className="body">
          {busy && (
            <>
              <progress />
              {busy}
            </>
          )}
          <div hidden={!!busy}>
            {title === "New project" ? (
              <Upload />
            ) : title === "Projects" ? (
              <Dashboard />
            ) : title === "Plan details" ? (
              <>
                <Details m={plan!} />
                <button className="primary" onClick={() => tool("Calibrate")}>
                  <ScanLine />
                  Calibrate scale
                </button>
              </>
            ) : title === "Settings" ? (
              <Settings />
            ) : title === "Export centre" ? (
              <>
                <p>
                  3D exports include visible layers at full height. OBJ contains
                  geometry only. Use a project backup to retain editable data.
                </p>
                {["GLB", "glTF", "OBJ", "PNG", "SVG", "JSON", "Archiform"].map(
                  (k, i) => (
                    <button
                      className="row export"
                      key={k}
                      onClick={async () => {
                        try {
                          set({ busy: "Preparing " + k });
                          await (
                            await import("./export")
                          ).download(k.toLowerCase());
                          modal("");
                          say("Export ready");
                        } catch (e) {
                          say((e as Error).message);
                        } finally {
                          set({ busy: "" });
                        }
                      }}
                    >
                      <Download />
                      {k}
                      <em>
                        {
                          [
                            "Binary model",
                            "Embedded model",
                            "Wavefront mesh",
                            "3D viewport",
                            "Floor plan",
                            "Architectural data",
                            "Project backup",
                          ][i]
                        }
                      </em>
                    </button>
                  ),
                )}
              </>
            ) : (
              <Library material={title === "Material library"} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
