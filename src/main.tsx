import { createRoot } from "react-dom/client";
import { Component, type ReactNode, useEffect } from "react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import {
  Box,
  ChevronDown,
  Save,
  Download,
  Undo2,
  Redo2,
  Move,
  RotateCw,
  Scaling,
  Ruler,
  Grid3X3,
  Fullscreen,
  MousePointer2,
  PanelsTopLeft,
  Columns2,
  SquareDashed,
  Plus,
  Minus,
  Focus,
  Settings,
  PanelLeft,
  PanelRight,
  Armchair,
  PenLine,
  CheckCheck,
  Layers,
  CloudCheck,
  House,
  Footprints,
  SlidersHorizontal,
  HardDrive,
  ChevronUp,
  Axis3D,
  SquareStack,
  Scan,
  Monitor,
  Orbit,
  LayoutDashboard,
  Sun,
  Info,
} from "lucide-react";
import {
  useStudio,
  set,
  get,
  tool,
  history,
  remove,
  select,
  open,
  save,
  projects,
  reset,
  say,
  ultra,
} from "./store";
import { Explorer, Properties, total } from "./panels";
import { Viewport, zoomBy } from "./Viewport";
import { Drawing } from "./Editor";
import { Dialogs, sample } from "./Dialogs";
import type { Quality } from "./materials";
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="error">
        3D rendering unavailable. Enable WebGL 2 or use 2D Plan.
      </div>
    ) : (
      this.props.children
    );
  }
}
function Studio() {
  let s = useStudio(),
    m = s.plan;
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        tool("Select");
        select("");
        return;
      }
      if (
        s.modal ||
        !m ||
        ["INPUT", "SELECT"].includes((e.target as Element).tagName)
      )
        return;
      if (e.key === "Delete") remove();
      if (e.ctrlKey || e.metaKey) {
        if (["z", "y", "s"].includes(e.key)) e.preventDefault();
        if (e.key === "z") history(!e.shiftKey);
        if (e.key === "y") history(false);
        if (e.key === "s") save(m, true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [s.modal, m]);
  if (!m)
    return <div className="loading">{s.notice || "Opening local studio…"}</div>;
  let walk = s.camera === "Walk",
    modal = (modal: string) => set({ modal }),
    zoom = (k: number) => {
      if (s.mode !== "3D")
        set({ zoom: Math.max(0.3, Math.min(6, s.zoom * k)) });
      if (s.mode !== "2D") zoomBy(k);
    };
  return (
    <>
      <header>
        <button
          className="brand"
          title="Projects"
          onClick={() => modal("Projects")}
        >
          <img src="/mark.svg" />
          ArchiForm <strong>AI</strong>
        </button>
        <hr />
        <button
          className="title"
          title="Projects"
          onClick={() => modal("Projects")}
        >
          <span>{m.name}</span>
          <ChevronDown />
        </button>
        <span className="saved">
          <CloudCheck />
          {s.saved}
        </span>
        <div className="spacer" />
        <button
          className="new"
          title="New project"
          onClick={() => modal("New project")}
        >
          <Plus />
          <span>New project</span>
        </button>
        <hr />
        <label className="quality">
          <Monitor />
          {s.quality}
          <ChevronDown />
          <select
            aria-label="Rendering quality"
            value={s.quality}
            onChange={(e) => set({ quality: e.target.value as Quality })}
          >
            <option>Performance</option>
            <option>Balanced</option>
            <option disabled={!ultra}>Ultra</option>
          </select>
        </label>
        <button title="Save" className="outline" onClick={() => save(m, true)}>
          <Save />
          <span>Save</span>
        </button>
        <button
          title="Export"
          className="primary"
          onClick={() => modal("Export centre")}
        >
          <Download />
          <span>Export</span>
        </button>
      </header>
      <nav>
        <div className="tools">
          <button
            title="Project explorer"
            className="mobile"
            onClick={() => set({ left: !s.left, right: false })}
          >
            <PanelLeft />
          </button>
          {[
            MousePointer2,
            Move,
            RotateCw,
            Scaling,
            Ruler,
            PenLine,
            Armchair,
          ].map((Icon, j) => {
            let name = [
              "Select",
              "Move",
              "Rotate",
              "Scale",
              "Measure",
              "Draw wall",
              "Add furniture",
            ][j];
            return (
              <button
                key={name}
                title={name}
                className={s.tool === name ? "active" : ""}
                onClick={() =>
                  j === 6 ? modal("Furniture library") : tool(name)
                }
              >
                <Icon />
              </button>
            );
          })}
          <hr />
          <button title="Undo" disabled={!s.canUndo} onClick={() => history()}>
            <Undo2 />
          </button>
          <button
            title="Redo"
            disabled={!s.canRedo}
            onClick={() => history(false)}
          >
            <Redo2 />
          </button>
        </div>
        <div className="modes">
          {["2D", "3D", "Split"].map((mode, j) => {
            let Icon = [SquareDashed, Box, Columns2][j];
            return (
              <button
                key={mode}
                className={s.mode === mode ? "active" : ""}
                onClick={() => {
                  tool("Select");
                  set({ mode });
                }}
              >
                <Icon />
                {["2D Plan", "3D View", "Split"][j]}
              </button>
            );
          })}
        </div>
        <div className="tools last">
          <button
            title="Grid"
            className={s.grid ? "active" : ""}
            onClick={() => set({ grid: !s.grid })}
          >
            <Grid3X3 />
          </button>
          <button title="Fit view" onClick={reset}>
            <Scan />
          </button>
          <button
            title="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Fullscreen />
          </button>
          <hr />
          <button title="Settings" onClick={() => modal("Settings")}>
            <Settings />
          </button>
          <button
            className="mobile"
            title="Properties"
            onClick={() => set({ right: !s.right, left: false })}
          >
            <PanelRight />
          </button>
        </div>
      </nav>
      <div className="work">
        <aside className={"left " + (s.left ? "reveal" : "")}>
          <Explorer />
        </aside>
        <main className={s.grid ? "gridbg" : ""}>
          {s.mode !== "3D" && (
            <div className="pane">
              <Drawing m={m} live />
            </div>
          )}
          {s.mode !== "2D" && (
            <div className="pane">
              <Guard>
                <Viewport />
              </Guard>
              <label className="camera float">
                <Box />
                {s.camera}
                <ChevronDown />
                <select
                  aria-label="Camera"
                  value={s.camera}
                  onChange={(e) => set({ camera: e.target.value })}
                >
                  {["Isometric", "Perspective", "Top", "Walk"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button
                className={"walk float " + (walk ? "active" : "")}
                title="Walkthrough"
                onClick={() => set({ camera: walk ? "Isometric" : "Walk" })}
              >
                <Footprints />
                {walk ? "Exit walk" : "Walkthrough"}
              </button>
            </div>
          )}
          {!walk && (
            <div className="zoom float">
              <button title="Zoom in" onClick={() => zoom(1.2)}>
                <Plus />
              </button>
              <button title="Zoom out" onClick={() => zoom(1 / 1.2)}>
                <Minus />
              </button>
              <button title="Reset view" onClick={reset}>
                <Focus />
              </button>
            </div>
          )}
          <div className="north">
            <b>N</b>
            <svg viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="16" fill="white" stroke="#d4dce6" />
              <path d="M18 5L10 27L18 22Z" fill="#43536c" />
              <path d="M18 5L26 27L18 22Z" fill="#9aa9c1" />
            </svg>
          </div>
          <div className="hint">
            {s.mode === "2D"
              ? s.tool === "Select"
                ? "Drag objects to move · Select to edit"
                : s.tool + " · Click two points"
              : walk
                ? "WASD to move · Drag to look"
                : "Left drag to orbit  ·  Right drag to pan  ·  Scroll to zoom"}
          </div>
        </main>
        <aside className={"right " + (s.right ? "reveal" : "")}>
          <Properties />
        </aside>
      </div>
      <footer>
        <span>
          <i />
          Local workspace
        </span>
        <hr />
        <button onClick={() => modal("Plan details")}>
          <Layers />
          Ground Floor
        </button>
        <hr />
        <span>{total(m).toFixed(1)} m²</span>
        <div className="spacer" />
        <button onClick={() => tool("Calibrate")}>
          <Ruler />
          {m.calibrated ? "Metres (m)" : "Assumed scale · Calibrate"}
        </button>
        <hr />
        <button title="Plan details" onClick={() => modal("Plan details")}>
          <Info />
          {m.provider}
        </button>
      </footer>
      <Dialogs />
      {s.notice && <div className="toast">{s.notice}</div>}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Studio />);
async function boot() {
  try {
    let id = localStorage.getItem("last");
    if (id) {
      let m = await projects.get(id);
      if (m) {
        open(m);
        return;
      }
    }
  } catch {
    say("Could not restore last session");
  }
  try {
    open(await sample());
  } catch (e) {
    set({ notice: String(e) });
  }
}
boot();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => say("Offline cache unavailable"));
