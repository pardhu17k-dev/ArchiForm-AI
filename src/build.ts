import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { type Plan, angle, lengthOf } from "./model";
import { type Quality, texture, finishes } from "./materials";
export const layers = {
  Floor: true,
  Walls: true,
  Doors: true,
  Windows: true,
  Furniture: true,
  Ceiling: false,
  Roof: false,
};
export type Layers = typeof layers;
export function pieces(m: Plan, w: Plan["walls"][number]) {
  let blocks: number[][] = [],
    x = 0;
  for (let o of m.openings
    .filter((o) => o.wall === w.id)
    .sort((a, b) => a.at - b.at)) {
    let left = o.at - o.width / 2;
    blocks.push(
      [x, left - x, 0, w.h],
      [left, o.width, 0, o.sill],
      [left, o.width, o.sill + o.height, w.h - o.height - o.sill],
    );
    x = left + o.width;
  }
  blocks.push([x, lengthOf(w) - x, 0, w.h]);
  return blocks.filter((v) => v[1] > 0.001 && v[3] > 0.001);
}
export function build(
  m: Plan,
  q: Quality = "Balanced",
  show = layers,
  selected = "",
  cut = false,
  batch = true,
) {
  let root = new T.Group(),
    mats = new Map<string, T.MeshStandardMaterial>(),
    cheap = q === "Performance",
    cube = new T.BoxGeometry(),
    round = cheap
      ? cube
      : new RoundedBoxGeometry(1, 1, 1, q === "Ultra" ? 2 : 1, 0.105),
    ball = new T.SphereGeometry(0.5, 12, 8),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 18);
  let id = "",
    parent = root;
  function mat(key: string) {
    let code = key + (id === selected ? "!" : "");
    if (!mats.has(code)) {
      let glass = key === "glass",
        map =
          typeof document !== "undefined" &&
          Object.keys(finishes).slice(0, 6).includes(key)
            ? texture(key, cheap ? 256 : q === "Ultra" ? 1024 : 512)
            : null;
      let a = new T.MeshStandardMaterial({
        color: glass ? "#80c3e6" : map ? "white" : finishes[key] || key,
        map,
        roughness: glass ? 0.17 : 0.82,
        transparent: glass,
        opacity: glass ? 0.47 : 1,
        side: T.DoubleSide,
      });
      if (id === selected) a.emissive.set("#1859a1");
      mats.set(code, a);
    }
    return mats.get(code)!;
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    geo: T.BufferGeometry = cube,
  ) {
    let mesh = new T.Mesh(geo, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.name = id;
    mesh.castShadow = color !== "glass";
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function local(x: number, z: number, r: number) {
    parent = new T.Group();
    parent.position.set(x, 0, z);
    parent.rotation.y = -r;
    root.add(parent);
  }
  let top = Math.max(...m.walls.map((w) => w.h));
  for (let r of m.rooms) {
    id = r.id;
    let shape = new T.Shape(r.poly.map(([x, z]) => new T.Vector2(x, -z)));
    function slab(y: number, h: number, key: string) {
      let geo = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }),
        uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      let mesh = new T.Mesh(geo, mat(key));
      mesh.name = id;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    if (show.Floor) slab(-0.13, 0.13, r.finish);
    if (show.Ceiling) slab(top, 0.075, "Chalk");
    if (show.Roof) slab(top + 0.075, 0.18, "Slate");
  }
  for (let w of m.walls) {
    id = w.id;
    local(...w.a, angle(w));
    let cap = cut ? 1.12 : w.h,
      t = w.t;
    if (show.Walls)
      for (let [x, width, y, height] of pieces(m, w)) {
        let h = Math.min(cap - y, height);
        if (h <= 0) continue;
        let a = x === 0 ? t / 2 : 0,
          b = Math.abs(x + width - lengthOf(w)) < 0.001 ? t / 2 : 0,
          c = x + (width + b - a) / 2;
        box(c, y + h / 2, 0, width + a + b, h, t, w.finish || m.paint);
        if (cut)
          box(c, y + h + 0.006, 0, width + a + b, 0.012, t + 0.002, "#526072");
        if (!y && !cheap)
          box(c, 0.055, 0, width + a + b, 0.11, t + 0.028, "#c2b9a9");
      }
    for (let o of m.openings.filter((o) => o.wall === w.id)) {
      id = o.id;
      let win = o.kind === "Window",
        y = o.sill,
        h = Math.min(cap + 0.06 - y, o.height),
        color = win ? "#425668" : "#996a48";
      if (!(win ? show.Windows : show.Doors) || h <= 0) continue;
      for (let s of [-1, 1])
        box(
          o.at + s * (o.width / 2 - 0.03),
          y + h / 2,
          0,
          0.06,
          h,
          t + 0.05,
          color,
        );
      if (!cut || win)
        box(o.at, y + h - 0.03, 0, o.width, 0.06, t + 0.045, color);
      if (win) {
        box(o.at, y + h / 2, 0, o.width, h, 0.035, "glass");
        box(o.at, y, 0, o.width, 0.065, t + 0.12, "#fafafa");
        box(o.at, y + h / 2, 0, 0.045, h, 0.06, color);
      } else if (!cut) {
        let door = box(
          o.at - o.width * 0.46,
          o.height / 2,
          o.width * 0.44,
          0.052,
          o.height - 0.08,
          o.width * 0.91,
          "#bf9166",
        );
        door.rotation.y = 0.06;
        box(
          o.at - o.width * 0.41,
          0.98,
          o.width * 0.82,
          0.115,
          0.07,
          0.075,
          "#c8a164",
          ball,
        );
      }
    }
  }
  const white = "#fffaf0",
    dark = "#383b40",
    wood = "#956746";
  if (show.Furniture)
    for (let i of m.items) {
      id = i.id;
      local(...i.p, i.r);
      let { w, d, color: c, name: n } = i;
      let pad = (
        x: number,
        y: number,
        z: number,
        a: number,
        b: number,
        e: number,
        k = c,
      ) => box(x, y, z, a, b, e, k, round);
      if (n === "Bed") {
        pad(0, 0.18, 0, w, 0.35, d, wood);
        pad(0, 0.41, 0, w, 0.22, d, white);
        pad(0, 0.83, -d * 0.48, w, 0.95, 0.12, "#887564");
        pad(0, 0.57, d * 0.14, w + 0.03, 0.19, d * 0.71);
        pad(0, 0.665, d * 0.33, w + 0.04, 0.036, d * 0.24, "#e9dfcf");
        for (let s of [-1, 1]) {
          pad(
            s * w * 0.23,
            0.61,
            -d * 0.29,
            w * 0.42,
            0.18,
            d * 0.22,
            white,
          ).rotation.y = s * 0.06;
          if (!cheap)
            pad(
              s * w * 0.21,
              0.71,
              -d * 0.19,
              w * 0.29,
              0.16,
              0.29,
            ).rotation.y = -s * 0.12;
        }
      } else if (n === "Sofa") {
        pad(0, 0.24, 0, w, 0.36, d);
        pad(0, 0.64, -0.405 * d, w, 0.62, d * 0.2);
        for (let s of [-1, 1]) pad(s * w * 0.46, 0.49, 0, w * 0.085, 0.55, d);
        for (let s of [-1, 0, 1]) {
          pad(s * w * 0.27, 0.47, 0.06, w * 0.266, 0.18, d * 0.76);
          pad(
            s * w * 0.27,
            0.75,
            -0.24 * d,
            w * 0.269,
            0.5,
            d * 0.19,
          ).rotation.x = -0.2;
        }
        if (!cheap)
          for (let s of [-1, 1])
            pad(
              s * w * 0.32,
              0.76,
              0,
              0.4,
              0.39,
              0.18,
              s > 0 ? "#c78c57" : "#f1e7ce",
            ).rotation.z = s * 0.29;
      } else if (["Table", "Chair", "Desk", "Coffee table"].includes(n)) {
        let h = n === "Chair" ? 0.46 : n === "Coffee table" ? 0.39 : 0.77;
        pad(0, h, 0, w, 0.105, d);
        for (let a of [-1, 1])
          for (let b of [-1, 1])
            box(a * 0.4 * w, h / 2, b * 0.38 * d, 0.06, h, 0.06, dark);
        if (n === "Chair") pad(0, 0.73, -d * 0.45, w, 0.51, 0.07);
        if (n === "Coffee table") {
          box(0, 0.009, 0, w * 1.9, 0.016, d * 2.26, "#e9decb");
          pad(0.19, h + 0.085, 0.02, 0.32, 0.064, 0.25, "#5e686c");
          box(-0.28, h + 0.146, 0, 0.18, 0.21, 0.18, white, cylinder);
        }
      } else if (n === "Plant") {
        box(0, 0.25, 0, w * 0.63, 0.49, d * 0.63, "#ede2d0", cylinder);
        for (let j = 0; j < (cheap ? 5 : 15); j++) {
          let a = j * 2.4;
          box(
            Math.sin(a) * w * 0.28,
            0.54 + j * 0.034,
            Math.cos(a) * d * 0.28,
            w * 0.38,
            0.56,
            d * 0.24,
            j % 2 ? c : "#689454",
            ball,
          ).rotation.set(Math.cos(a) * 0.83, a, -Math.sin(a) * 0.83);
        }
      } else if (n === "Stairs") {
        for (let j = 0; j < 14; j++)
          box(
            0,
            (j + 1) * 0.1,
            ((j - 6.5) * d) / 14,
            w,
            (j + 1) * 0.2,
            d / 14,
            c,
          );
      } else if (n === "Toilet") {
        pad(0, 0.46, -d * 0.36, w, 0.88, d * 0.23);
        box(0, 0.24, 0.05, w, 0.47, d * 0.84, c, cylinder);
        box(0, 0.48, 0.05, w * 0.66, 0.02, d * 0.52, "#c4cbcb", cylinder);
      } else if (n === "Shower") {
        box(0, 0.04, 0, w, 0.08, d, white);
        for (let s of [-1, 1]) box(w * 0.49 * s, 1, 0, 0.02, 2, d, "glass");
        box(0, 1, -d * 0.48, w, 2, 0.03, "glass");
      } else {
        let h =
          (
            {
              Sink: 0.86,
              Wardrobe: 2.1,
              Fridge: 1.86,
              Cabinet: 0.9,
              Column: top,
            } as Record<string, number>
          )[n] || 0.54;
        box(0, h / 2, 0, w, h, d, c);
        if (n === "TV unit") {
          box(0, h + 0.46, 0, w * 0.86, 0.85, 0.065, "#222b32");
          box(0, h + 0.04, 0, 0.48, 0.08, 0.27, dark);
        }
        if (n === "Cabinet" || n === "Sink") {
          box(0, h + 0.035, 0, w + 0.025, 0.07, d + 0.04, white);
          if (n === "Sink")
            pad(0, h + 0.08, 0, w * 0.75, 0.045, d * 0.68, "#bacacd");
        }
        if (n === "Nightstand") {
          box(0, h + 0.15, 0, 0.075, 0.28, 0.075, wood, cylinder);
          box(0, h + 0.32, 0, 0.31, 0.25, 0.31, white, cylinder);
        }
        if (!cheap && ["Wardrobe", "Cabinet", "Fridge"].includes(n))
          for (let j = 0; j < 3; j++) {
            box(
              ((j - 1) * w) / 3,
              h / 2,
              d / 2,
              w / 3 - 0.014,
              h - 0.05,
              0.025,
              c,
            );
            box(
              ((j - 1) * w) / 3,
              h * 0.68,
              d / 2 + 0.03,
              0.12,
              0.025,
              0.032,
              dark,
            );
          }
      }
    }
  if (!batch) return root;
  root.updateMatrixWorld();
  let groups = new Map<string, T.Mesh[]>();
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      let key = obj.geometry.uuid + obj.material.uuid;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(obj);
    }
  });
  let result = new T.Group();
  for (let list of groups.values()) {
    let a = list[0],
      mesh = new T.InstancedMesh(a.geometry, a.material, list.length);
    mesh.userData.ids = list.map((v, i) => {
      mesh.setMatrixAt(i, v.matrixWorld);
      return v.name;
    });
    mesh.castShadow = a.castShadow;
    mesh.receiveShadow = true;
    result.add(mesh);
  }
  return result;
}
export function dispose(root: T.Group) {
  let resources = new Set<{ dispose: () => void }>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      resources.add(o.geometry);
      resources.add(o.material);
      if (o.material.map) resources.add(o.material.map);
      if (o instanceof T.InstancedMesh) resources.add(o);
    }
  });
  resources.forEach((r) => r.dispose());
}
