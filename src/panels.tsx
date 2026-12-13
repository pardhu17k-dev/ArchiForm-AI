import { useState } from "react";
import {
  Layers,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  DoorOpen,
  BrickWall,
  AppWindow,
  Armchair,
  Box,
  Plus,
  Trash2,
  Sun,
  SunMedium,
  PaintBucket,
  SquareDashed,
  LayoutGrid,
  BedDouble,
  Bath,
  CookingPot,
  Sofa,
  Scan,
  Settings2,
  Check,
  PanelLeftClose,
  X,
  House,
  Monitor,
} from "lucide-react";
import { useStudio, set, select, tool, edit, remove, say } from "./store";
import {
  area,
  angle,
  lengthOf,
  opening,
  bounds,
  extent,
  type Point,
  type Plan,
  along,
} from "./model";
import { type Layers as LayerSet } from "./build";
import { finishes, texture } from "./materials";
import { catalog, item, place } from "./furniture";
import { useMemo } from "react";
export const total = (m: Plan) => m.rooms.reduce((s, r) => s + area(r.poly), 0);
export function Library({ material = false }: { material?: boolean }) {
  let { plan, selected } = useStudio(),
    m = plan!;
  return (
    <div className="library">
      {material
        ? Object.keys(finishes).map((k) => (
            <button
              key={k}
              onClick={() => {
                applyFinish(k);
                set({ modal: "" });
              }}
            >
              <Swatch name={k} />
              {k}
            </button>
          ))
        : Object.keys(catalog).map((name) => (
            <button
              key={name}
              onClick={() => {
                let id = "";
                if (
                  edit((m) => {
                    let room = m.rooms.find((r) => r.id === selected);
                    for (let r of room ? [room] : m.rooms) {
                      let v = place(m, r, name);
                      if (v) {
                        id = v.id;
                        v.source = "Confirmed";
                        break;
                      }
                    }
                    if (!id) {
                      if (m.rooms.length)
                        throw Error(
                          "No clear space here. Select a larger room.",
                        );
                      let v = item(name, extent(m).c);
                      m.items.push(v);
                      id = v.id;
                    }
                  })
                ) {
                  set({ modal: "" });
                  select(id);
                }
              }}
            >
              <RoomIcon name={name} />
              {name}
            </button>
          ))}
    </div>
  );
}
function RoomIcon({ name }: { name: string }) {
  let Icon = /bed/i.test(name)
    ? BedDouble
    : /bath|sink|shower|toilet/i.test(name)
      ? Bath
      : /kitchen|cabinet/i.test(name)
        ? CookingPot
        : /living|sofa/i.test(name)
          ? Sofa
          : /office|desk/i.test(name)
            ? Monitor
            : Box;
  return <Icon />;
}
export function Explorer() {
  let { plan, selected, show } = useStudio(),
    m = plan!,
    [expanded, toggle] = useState(["Rooms"]),
    [floor, setFloor] = useState(true);
  let groups = [
    {
      name: "Rooms",
      icon: LayoutGrid,
      rows: m.rooms.map((r) => ({
        id: r.id,
        title: r.name,
        end: area(r.poly).toFixed(1) + " m²",
      })),
    },
    {
      name: "Walls",
      icon: BrickWall,
      rows: m.walls.map((w, i) => ({
        id: w.id,
        title: "Wall " + (i + 1),
        end: lengthOf(w).toFixed(2) + " m",
      })),
    },
    ...(["Door", "Window"] as const).map((k) => ({
      name: k + "s",
      icon: k === "Door" ? DoorOpen : AppWindow,
      rows: m.openings
        .filter((o) => o.kind === k)
        .map((o, i) => ({
          id: o.id,
          title: k + " " + (i + 1),
          end: o.width.toFixed(2) + " m",
        })),
    })),
    {
      name: "Furniture",
      icon: Armchair,
      rows: m.items.map((i) => ({ id: i.id, title: i.name, end: "" })),
    },
  ];
  return (
    <>
      <h3>
        Project explorer
        <button
          title="Hide explorer"
          onClick={() => set({ left: innerWidth > 950 })}
        >
          <PanelLeftClose />
        </button>
      </h3>
      <section>
        <div className="caption">
          Hierarchy{" "}
          <button
            title="Add furniture"
            onClick={() => set({ modal: "Furniture library" })}
          >
            <Plus />
          </button>
        </div>
        <div className={"row floor " + (!selected ? "active" : "")}>
          <button title="Toggle hierarchy" onClick={() => setFloor(!floor)}>
            {floor ? <ChevronDown /> : <ChevronRight />}
          </button>
          <button className="grow" onClick={() => select("")}>
            <Layers />
            Ground Floor
          </button>
        </div>
        {floor &&
          groups.map((g) => {
            let on = expanded.includes(g.name);
            return (
              <div key={g.name}>
                <button
                  className="row group"
                  onClick={() =>
                    toggle(
                      on
                        ? expanded.filter((x) => x !== g.name)
                        : [...expanded, g.name],
                    )
                  }
                >
                  {on ? <ChevronDown /> : <ChevronRight />}
                  <g.icon />
                  {g.name}
                  <small>{g.rows.length}</small>
                </button>
                {on && (
                  <div className="branch">
                    {g.rows.map((r) => (
                      <button
                        className={"row " + (selected === r.id ? "active" : "")}
                        key={r.id}
                        onClick={() => select(r.id)}
                      >
                        {g.name === "Rooms" ? (
                          <RoomIcon name={r.title} />
                        ) : null}
                        <span>{r.title}</span>
                        <em>{r.end}</em>
                      </button>
                    ))}
                    {!g.rows.length && <p>None on this floor</p>}
                  </div>
                )}
              </div>
            );
          })}
      </section>
      <section>
        <div className="caption">
          Layers
          <Layers />
        </div>
        {(Object.keys(show) as (keyof LayerSet)[]).map((k) => (
          <button
            className={"row layer " + (show[k] ? "" : "muted")}
            key={k}
            onClick={() => set({ show: { ...show, [k]: !show[k] } })}
          >
            <i />
            {k}
            {show[k] ? <Eye /> : <EyeOff />}
          </button>
        ))}
      </section>
    </>
  );
}
export function NumberField({
  label,
  v,
  change,
  unit = "m",
}: {
  label: string;
  v: number;
  change: (n: number) => void;
  unit?: string;
}) {
  return (
    <label className="field">
      {label}
      <span>
        <input
          type="number"
          key={v}
          step=".05"
          defaultValue={+v.toFixed(3)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            let n = e.target.valueAsNumber;
            if (Number.isFinite(n) && Math.abs(v - n) > 0.00051) change(n);
            e.target.value = String(+v.toFixed(3));
          }}
        />
        {unit}
      </span>
    </label>
  );
}
function Swatch({ name }: { name: string }) {
  let url = useMemo(
    () =>
      Object.keys(finishes).slice(0, 6).includes(name)
        ? texture(name, 128).image.toDataURL()
        : "",
    [name],
  );
  return (
    <i
      className="swatch"
      style={{
        background:
          finishes[name] + (url ? " url(" + url + ") center/cover" : ""),
      }}
    />
  );
}
function applyFinish(k: string, wall = false) {
  let id = useStudio.getState().selected;
  edit((m) => {
    let w = m.walls.find((w) => w.id === id),
      r = m.rooms.find((r) => r.id === id);
    if (w) w.finish = k;
    else if (wall) {
      m.paint = k;
      m.walls.forEach((w) => delete w.finish);
    } else if (r) r.finish = k;
    else m.rooms.forEach((r) => (r.finish = k));
  });
}
function Finish({
  name,
  label,
  wall = false,
}: {
  name: string;
  label: string;
  wall?: boolean;
}) {
  return (
    <label className="finish">
      <Swatch name={name} />
      <div>
        {label}
        <b>{name}</b>
      </div>
      <ChevronDown />
      <select
        aria-label={label}
        value={name}
        onChange={(e) => applyFinish(e.target.value, wall)}
      >
        {Object.keys(finishes).map((k) => (
          <option key={k}>{k}</option>
        ))}
      </select>
    </label>
  );
}
export function Properties() {
  let { plan, selected: id, sun, ambient, cut, tool: action } = useStudio(),
    m = plan!,
    wi = m.walls.findIndex((w) => w.id === id),
    w = m.walls[wi],
    i = m.items.find((i) => i.id === id),
    o = m.openings.find((o) => o.id === id),
    r = m.rooms.find((r) => r.id === id),
    obj = w || i || o || r,
    whole = !obj;
  function change(key: string, v: unknown) {
    edit((p) => {
      let a = [...p.walls, ...p.rooms, ...p.items, ...p.openings].find(
        (v) => v.id === id,
      )!;
      Object.assign(a, { [key]: v, source: "Confirmed", confidence: 1 });
    }, !!w);
  }
  function transform(k: number, y = 0) {
    edit((p) => {
      let v = p.items.find((a) => a.id === id),
        a = p.walls.find((a) => a.id === id),
        b = p.openings.find((a) => a.id === id);
      if (action === "Move") {
        if (v) {
          v.p[0] += k;
          v.p[1] += y;
        }
        if (a)
          for (let q of [a.a, a.b]) {
            q[0] += k;
            q[1] += y;
          }
        if (b) b.at += k;
      } else if (action === "Rotate") {
        if (v) v.r += k;
        if (a) {
          let h = lengthOf(a) / 2,
            c = along(a, h),
            dx = h * Math.cos(angle(a) + k),
            dy = h * Math.sin(angle(a) + k);
          a.a = [c[0] - dx, c[1] - dy];
          a.b = [c[0] + dx, c[1] + dy];
        }
      } else if (action === "Scale") {
        if (v) {
          v.w *= k;
          v.d *= k;
        }
        if (a) a.b = along(a, k * lengthOf(a));
        if (b) b.width *= k;
      }
      let obj = v || a || b;
      if (obj) obj.source = "Confirmed";
    }, !!w);
  }
  let title = w
    ? "Wall " + (wi + 1)
    : o?.kind || i?.name || r?.name || "Ground Floor";
  function resize(axis: number, n: number) {
    if (!r || n <= 0) return;
    let b = bounds(r.poly),
      start = axis ? b.y : b.x,
      end = start + (axis ? b.d : b.w),
      delta = start + n - end;
    edit((m) => {
      let transform = (p: Point) => {
        if (p[axis] >= end - 0.001) p[axis] += delta;
      };
      for (let w of m.walls) {
        let a = lengthOf(w);
        transform(w.a);
        transform(w.b);
        for (let o of m.openings.filter((o) => o.wall === w.id))
          o.at *= lengthOf(w) / a;
      }
      for (let i of m.items) transform(i.p);
    }, true);
  }
  return (
    <>
      <h3>
        Properties
        <button
          title="Clear selection"
          onClick={() => {
            select("");
            set({ right: false });
          }}
        >
          {id ? <X /> : <Settings2 />}
        </button>
      </h3>
      <section>
        <div className="object">
          <div className="objecticon">
            {whole ? <Layers /> : <RoomIcon name={title} />}
          </div>
          <div>
            <b>{title}</b>
            <p>
              {whole
                ? m.rooms.length + " rooms  ·  " + total(m).toFixed(1) + " m²"
                : obj.source +
                  ("confidence" in obj
                    ? " · " + Math.round(Number(obj.confidence) * 100) + "%"
                    : "")}
            </p>
          </div>
        </div>
        {!m.calibrated && (
          <button className="warn" onClick={() => tool("Calibrate")}>
            Assumed scale · Calibrate
          </button>
        )}
      </section>
      <section>
        <div className="caption">
          {action === "Select" ? "Dimensions" : action}
          <SquareDashed />
        </div>
        {(w || i || o) && action === "Move" && (
          <div className="nudge">
            <button onClick={() => transform(-0.1)}>←</button>
            <button onClick={() => transform(0.1)}>→</button>
            {!o && (
              <>
                <button onClick={() => transform(0, -0.1)}>↑</button>
                <button onClick={() => transform(0, 0.1)}>↓</button>
              </>
            )}{" "}
            0.1 m
          </div>
        )}
        {(w || i) && action === "Rotate" && (
          <div className="nudge">
            <button onClick={() => transform(-Math.PI / 12)}>−15°</button>
            <button onClick={() => transform(Math.PI / 12)}>+15°</button>
            <button onClick={() => transform(Math.PI / 2)}>+90°</button>
          </div>
        )}
        {(w || i || o) && action === "Scale" && (
          <div className="nudge">
            <button onClick={() => transform(0.9)}>−10%</button>
            <button onClick={() => transform(1.1)}>+10%</button>
          </div>
        )}
        {r && (
          <label>
            Room name
            <input
              className="text"
              key={r.id}
              defaultValue={r.name}
              onBlur={(e) => {
                if (e.target.value) change("name", e.target.value);
              }}
            />
          </label>
        )}
        <div className="fields" key={id}>
          {(whole || w) && (
            <>
              <NumberField
                label="Wall height"
                v={(w || m.walls[0]).h}
                change={(h) => {
                  if (
                    edit((m) =>
                      m.walls.forEach((a) => {
                        if (whole || a.id === id) a.h = h;
                      }),
                    )
                  )
                    set({ cut: false });
                }}
              />
              <NumberField
                label="Thickness"
                v={(w || m.walls[0]).t}
                change={(t) =>
                  edit((m) =>
                    m.walls.forEach((a) => {
                      if (whole || a.id === id) {
                        a.t = t;
                        a.thicknessKnown = true;
                      }
                    }),
                  )
                }
              />
            </>
          )}
          {w && (
            <>
              <NumberField
                label="Length"
                v={lengthOf(w)}
                change={(n) => n > 0 && change("b", along(w, n))}
              />
              <NumberField
                label="Rotation"
                v={(angle(w) * 180) / Math.PI}
                unit="°"
                change={(a) =>
                  change("b", [
                    w.a[0] + lengthOf(w) * Math.cos((a * Math.PI) / 180),
                    w.a[1] + lengthOf(w) * Math.sin((a * Math.PI) / 180),
                  ])
                }
              />
              {(["a", "b"] as const).flatMap((k) =>
                w[k].map((v, j) => (
                  <NumberField
                    key={k + j}
                    label={k.toUpperCase() + " " + (j ? "Y" : "X")}
                    v={v}
                    change={(n) =>
                      change(
                        k,
                        w[k].map((x, l) => (j === l ? n : x)),
                      )
                    }
                  />
                )),
              )}
            </>
          )}
          {i && (
            <>
              {i.p.map((v, j) => (
                <NumberField
                  key={j}
                  label={j ? "Position Y" : "Position X"}
                  v={v}
                  change={(n) => change("p", j ? [i.p[0], n] : [n, i.p[1]])}
                />
              ))}
              <NumberField
                label="Width"
                v={i.w}
                change={(v) => change("w", v)}
              />
              <NumberField
                label="Depth"
                v={i.d}
                change={(v) => change("d", v)}
              />
              <NumberField
                label="Rotation"
                unit="°"
                v={(i.r * 180) / Math.PI}
                change={(v) => change("r", (v * Math.PI) / 180)}
              />
              <label>
                Colour
                <input
                  type="color"
                  value={i.color}
                  onChange={(e) => change("color", e.target.value)}
                />
              </label>
            </>
          )}
          {o &&
            (["at", "width", "height", "sill"] as const).map((k) => (
              <NumberField
                key={k}
                label={k === "at" ? "Offset" : k}
                v={o[k]}
                change={(n) => change(k, n)}
              />
            ))}
          {r && (
            <>
              <NumberField
                label="Width"
                v={bounds(r.poly).w}
                change={(n) => resize(0, n)}
              />
              <NumberField
                label="Depth"
                v={bounds(r.poly).d}
                change={(n) => resize(1, n)}
              />
            </>
          )}
        </div>
        {r && (
          <p>{area(r.poly).toFixed(2)} m² · Resizing shifts adjoining walls.</p>
        )}
        {(whole || w) && (
          <>
            <p>Heights are editable assumptions.</p>
            <button className="row" onClick={() => set({ cut: !cut })}>
              Cutaway walls
              <i className={"switch " + (cut ? "on" : "")} />
            </button>
          </>
        )}
        {w && (
          <div className="fields">
            {(["Door", "Window"] as const).map((k) => (
              <button
                className="outline"
                key={k}
                onClick={() => {
                  let a = opening(w, lengthOf(w) / 2, k);
                  if (edit((m) => m.openings.push(a))) select(a.id);
                }}
              >
                <Plus />
                {k}
              </button>
            ))}
          </div>
        )}
        {(w || i || o) && (
          <button className="danger" onClick={remove}>
            <Trash2 />
            Remove {title}
          </button>
        )}
      </section>
      {(whole || r || w) && (
        <section>
          <div className="caption">
            Materials
            <PaintBucket />
          </div>
          {!w && (
            <Finish
              label="Flooring"
              name={r?.finish || m.rooms[0]?.finish || "Natural oak"}
            />
          )}
          {!r && (
            <Finish wall label="Wall finish" name={w?.finish || m.paint} />
          )}
          <button
            className="outline full"
            onClick={() => set({ modal: "Material library" })}
          >
            <LayoutGrid />
            Material library
          </button>
        </section>
      )}
      <section>
        <div className="caption">
          Lighting
          <Sun />
        </div>
        {[sun, ambient].map((v, j) => (
          <label key={j} className="slider">
            <span>
              {j ? <SunMedium /> : <Sun />}
              {j ? "Ambient light" : "Sunlight"}
              <em>{v}%</em>
            </span>
            <input
              type="range"
              value={v}
              onChange={(e) =>
                set(j ? { ambient: +e.target.value } : { sun: +e.target.value })
              }
            />
          </label>
        ))}
      </section>
      <section>
        <button className="outline full" onClick={() => tool("Calibrate")}>
          <Scan />
          Calibrate scale
        </button>
        <button className="row" onClick={() => set({ modal: "Plan details" })}>
          Plan details
          <ChevronRight />
        </button>
      </section>
    </>
  );
}
