import { create } from "zustand";
import Dexie, { type Table } from "dexie";
import {
  validate,
  type Plan,
  type Point,
  dist,
  fit,
  wall,
  extent,
} from "./model";
import { faces } from "./geometry";
import { layers } from "./build";
import type { Quality } from "./materials";
const db = new Dexie("ArchiFormStudio");
db.version(1).stores({ projects: "id,updated" });
export const projects: Table<Plan, string> = db.table("projects");
let undo: Plan[] = [],
  redo: Plan[] = [];
const ram = (navigator as any).deviceMemory;
export const ultra =
  (ram ? ram >= 8 : true) && navigator.hardwareConcurrency >= 8;
const initial = {
  plan: null as Plan | null,
  selected: "",
  mode: "3D",
  tool: "Select",
  first: null as Point | null,
  notice: "",
  modal: "",
  show: layers,
  grid: true,
  cut: true,
  quality: ((ram && ram <= 4) || navigator.hardwareConcurrency <= 2
    ? "Performance"
    : "Balanced") as Quality,
  camera: "Isometric",
  reset: 0,
  sun: 68,
  ambient: 65,
  speed: 2,
  eye: 1.6,
  zoom: 1,
  saved: "Saving",
  canUndo: false,
  canRedo: false,
  busy: "",
  left: false,
  right: false,
};
export const useStudio = create<typeof initial>(() => initial);
export const set = useStudio.setState,
  get = useStudio.getState;
let timer: number;
export function say(notice: string) {
  set({ notice });
  clearTimeout(timer);
  timer = window.setTimeout(() => set({ notice: "" }), 4800);
}
export async function save(m = get().plan, manual = false) {
  if (!m) return;
  try {
    await projects.put(m);
    if (m === get().plan) {
      localStorage.setItem("last", m.id);
      set({ saved: "Saved locally" });
      if (manual) say("Project saved on this device");
    }
  } catch {
    set({ saved: "Save failed" });
    say("Local storage unavailable. Export a backup.");
  }
}
function update(plan: Plan) {
  plan = { ...plan, updated: Date.now() };
  set({
    plan,
    canUndo: !!undo.length,
    canRedo: !!redo.length,
    saved: "Saving",
  });
  void save(plan);
}
export function open(m: Plan) {
  validate(m);
  undo = [];
  redo = [];
  set({ ...initial, quality: get().quality, reset: get().reset + 1 });
  update(m);
}
export function edit(fn: (m: Plan) => void, rebuild = false) {
  let old = get().plan!;
  try {
    let m = structuredClone(old);
    fn(m);
    if (rebuild) m.rooms = faces(m.walls, m.rooms);
    validate(m);
    undo.push(old);
    if (undo.length > 50) undo.shift();
    redo = [];
    update(m);
    return true;
  } catch (e) {
    say((e as Error).message);
    return false;
  }
}
export function history(back = true) {
  let m = (back ? undo : redo).pop();
  if (m) {
    (back ? redo : undo).push(get().plan!);
    set({ selected: "" });
    update(m);
  }
}
export function select(selected: string) {
  set({ selected, right: !!selected && innerWidth < 950 });
}
export function tool(tool: string) {
  set({
    tool,
    first: null,
    mode: ["Measure", "Draw wall", "Calibrate"].includes(tool)
      ? "2D"
      : get().mode,
    modal: "",
    right: false,
    left: false,
  });
  if (tool !== "Select")
    say(
      ["Draw wall", "Measure", "Calibrate"].includes(tool)
        ? "Click two points on the plan"
        : "Select an object to edit its " +
            (
              {
                Move: "position",
                Rotate: "rotation",
                Scale: "dimensions",
              } as any
            )[tool],
    );
}
export function point(p: Point) {
  let { first, tool: action, plan } = get();
  if (!plan) return;
  if (action === "Draw wall") {
    let snap = plan.walls
      .flatMap((w) => [w.a, w.b])
      .find((q) => dist(q, p) < 0.18);
    p = snap || (p.map((n) => Math.round(n * 10) / 10) as Point);
  }
  if (!first) {
    set({ first: p });
    return;
  }
  let d = dist(first, p);
  if (d < 0.01) return;
  if (action === "Measure")
    say(d.toFixed(3) + " m" + (plan.calibrated ? "" : " • assumed scale"));
  if (action === "Calibrate") {
    let v = prompt("Real distance in metres", d.toFixed(2));
    if (v) edit((m) => fit(m, +v / d));
  }
  if (action === "Draw wall") {
    let w = wall(first, p);
    if (
      edit((m) => {
        m.walls.push(w);
      }, true)
    )
      select(w.id);
  }
  set({ first: null });
}
export function remove() {
  let { selected: id, plan: m } = get();
  if (!m || !id || m.rooms.some((r) => r.id === id)) return;
  if (
    edit(
      (m) => {
        m.items = m.items.filter((i) => i.id !== id);
        m.openings = m.openings.filter((o) => o.wall !== id && o.id !== id);
        m.walls = m.walls.filter((w) => w.id !== id);
      },
      m.walls.some((w) => w.id === id),
    )
  )
    select("");
}
export function reset() {
  set({ reset: get().reset + 1, zoom: 1 });
}
export function footprint(m: Plan) {
  let { x, y, w, d } = extent(m),
    p = Math.max(w, d) * 0.09;
  return [x - p, y - p, w + p * 2, d + p * 2].join(" ");
}
