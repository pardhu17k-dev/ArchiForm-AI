import { useRef } from "react";
import { get, point, select, useStudio, footprint, edit } from "./store";
import { bounds, along, project, type Point, type Plan } from "./model";
import { finishes } from "./materials";
import { layers } from "./build";
export function Drawing({ m, live = false }: { m: Plan; live?: boolean }) {
  let s = useStudio(),
    show = live ? s.show : layers,
    selected = live ? s.selected : "",
    multi = live && ["Draw wall", "Calibrate", "Measure"].includes(s.tool);
  let drag = useRef<{ id: string; p: Point } | null>(null);
  const color = (id: string, c: string) => (id === selected ? "#3677ed" : c);
  function coords(e: React.PointerEvent<SVGSVGElement>): Point {
    let p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()!.inverse(),
    );
    return [p.x, p.y];
  }
  return (
    <svg
      className="plan"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={footprint(m)}
      style={{
        cursor: multi ? "crosshair" : "default",
        transform: live ? "scale(" + s.zoom + ")" : undefined,
      }}
      onPointerDown={(e) => {
        if (!live) return;
        let p = coords(e);
        if (multi) {
          point(p);
          return;
        }
        let id =
          (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ||
          "";
        select(id);
        if (id) {
          drag.current = { id, p };
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        let { id, p } = drag.current,
          q = coords(e);
        drag.current = null;
        let dx = q[0] - p[0],
          dy = q[1] - p[1];
        if (Math.hypot(dx, dy) < 0.04) return;
        if (m.rooms.some((r) => r.id === id)) return;
        edit(
          (m) => {
            let i = m.items.find((i) => i.id === id),
              w = m.walls.find((w) => w.id === id),
              o = m.openings.find((o) => o.id === id);
            if (i) {
              i.p = [i.p[0] + dx, i.p[1] + dy];
              i.source = "Confirmed";
            }
            if (w) {
              for (let a of [w.a, w.b]) {
                a[0] += dx;
                a[1] += dy;
              }
              w.source = "Confirmed";
            }
            if (o) {
              o.at = project(
                m.walls.find((w) => w.id === o.wall)!,
                q,
              );
              o.source = "Confirmed";
            }
          },
          !!get().plan?.walls.some((w) => w.id === id),
        );
      }}
    >
      {show.Floor &&
        m.rooms.map((r) => (
          <polygon
            key={r.id}
            data-id={r.id}
            fill={color(r.id, finishes[r.finish])}
            fillOpacity=".43"
            points={r.poly.join(" ")}
          />
        ))}
      {show.Walls &&
        m.walls.map((w) => (
          <line
            data-id={w.id}
            key={w.id}
            x1={w.a[0]}
            y1={w.a[1]}
            x2={w.b[0]}
            y2={w.b[1]}
            stroke={color(w.id, "#374354")}
            strokeWidth={w.t}
            strokeLinecap="square"
          />
        ))}
      {m.openings.map((o) => {
        let w = m.walls.find((w) => w.id === o.wall)!,
          a = along(w, o.at - o.width / 2),
          b = along(w, o.at + o.width / 2);
        return (
          (o.kind === "Door" ? show.Doors : show.Windows) && (
            <line
              key={o.id}
              data-id={o.id}
              x1={a[0]}
              x2={b[0]}
              y1={a[1]}
              y2={b[1]}
              stroke={color(o.id, o.kind === "Door" ? "#e8b168" : "#89c5dc")}
              strokeWidth={w.t + 0.06}
            />
          )
        );
      })}
      {show.Furniture &&
        m.items.map((i) => (
          <rect
            data-id={i.id}
            key={i.id}
            transform={
              "translate(" + i.p + ") rotate(" + (i.r * 180) / Math.PI + ")"
            }
            x={-i.w / 2}
            y={-i.d / 2}
            rx=".06"
            width={i.w}
            height={i.d}
            stroke="#656764"
            strokeWidth=".018"
            fill={color(i.id, i.color)}
          />
        ))}
      {show.Floor &&
        m.rooms.map((r) => {
          let [x, y] = bounds(r.poly).c;
          return (
            <text
              key={r.id}
              pointerEvents="none"
              x={x}
              y={y}
              textAnchor="middle"
              fontSize=".205"
              fontWeight="600"
              stroke="white"
              strokeWidth=".054"
              paintOrder="stroke"
              fill="#283748"
            >
              {r.name}
            </text>
          );
        })}
      {live && s.first && (
        <circle cx={s.first[0]} cy={s.first[1]} r=".09" fill="#2563eb" />
      )}
    </svg>
  );
}
