import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { extent, bounds, project, dist, along, type Point } from "./model";
import { useStudio, set, select, get, say } from "./store";
import { build, dispose } from "./build";
export const metrics = { fps: 0, ms: 0, calls: 0, triangles: 0, textures: 0 };
export let zoomBy = (k: number) => set({ zoom: get().zoom * k });
function Scene() {
  let {
      plan,
      selected,
      show,
      quality: q,
      cut,
      camera: mode,
      reset,
      sun,
      ambient,
      eye,
      speed,
    } = useStudio(),
    m = plan!,
    walk = mode === "Walk",
    low = q === "Performance";
  let { camera, gl, invalidate, size, setDpr } = useThree(),
    controls = useRef<any>(null),
    keys = useRef(new Set<string>()),
    stat = useRef({ n: 0, time: 0, slow: 0 });
  let model = useMemo(
    () => build(m, q, show, selected, cut && !walk),
    [m, q, show, selected, cut, walk],
  );
  useEffect(() => () => dispose(model), [model]);
  let { w, d, c } = extent(m),
    span = Math.max(w, d, 3);
  let target = useMemo(
    () => new T.Vector3(c[0], 0.45, c[1]),
    [reset, m.id, mode],
  );
  useEffect(() => {
    let el = gl.domElement;
    if (!walk) {
      camera.up.set(0, 1, 0);
      let dir =
        mode === "Top"
          ? new T.Vector3(0, 1, 0.00001)
          : new T.Vector3(0.61, 1.11, 1);
      let fit = Math.max(
        (w * 0.86 + d * 0.53 + 0.8) / size.width,
        (w * 0.41 + d * 0.66 + 1.6) / size.height,
      );
      if (mode === "Top")
        fit = Math.max((w + 1) / size.width, (d + 1) / size.height);
      camera.position
        .copy(target)
        .addScaledVector(
          dir.normalize(),
          camera instanceof T.OrthographicCamera
            ? span * 3
            : fit * size.height * 1.68,
        );
      camera.zoom = camera instanceof T.OrthographicCamera ? 0.9 / fit : 1;
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      controls.current?.target.copy(target);
      controls.current?.update();
      invalidate();
      zoomBy = (k) => {
        camera.zoom = T.MathUtils.clamp(camera.zoom * k, 0.03, 3000);
        camera.updateProjectionMatrix();
        invalidate();
      };
      return;
    }
    let room = m.rooms.find((r) => r.id === selected) || m.rooms[0],
      p = room ? bounds(room.poly).c : c;
    camera.position.set(p[0], eye, p[1]);
    camera.rotation.order = "YXZ";
    camera.rotation.set(0, 0, 0);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    const down = (e: KeyboardEvent) => {
        keys.current.add(e.code);
        invalidate();
      },
      up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const move = (e: MouseEvent) => {
      if (e.buttons === 1) {
        camera.rotation.y -= e.movementX * 0.004;
        camera.rotation.x = T.MathUtils.clamp(
          camera.rotation.x - e.movementY * 0.004,
          -1.45,
          1.45,
        );
        invalidate();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    el.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      el.removeEventListener("mousemove", move);
      keys.current.clear();
    };
  }, [mode, reset, m.id, size.width, size.height, camera]);
  useEffect(() => {
    setDpr(low ? 0.85 : Math.min(devicePixelRatio, q === "Ultra" ? 2 : 1.5));
    invalidate();
  }, [q]);
  useFrame((_, dt) => {
    if (walk) {
      let pressed = (k: string) => +keys.current.has("Key" + k),
        delta = new T.Vector3(
          pressed("D") - pressed("A"),
          0,
          pressed("S") - pressed("W"),
        )
          .normalize()
          .multiplyScalar(Math.min(dt, 0.035) * speed)
          .applyAxisAngle(new T.Vector3(0, 1, 0), camera.rotation.y);
      let next = camera.position.clone().add(delta),
        p: Point = [next.x, next.z];
      if (
        !m.walls.some((w) => {
          let t = project(w, p);
          return (
            dist(along(w, t), p) < w.t / 2 + 0.13 &&
            !m.openings.some(
              (o) =>
                o.kind === "Door" &&
                o.wall === w.id &&
                Math.abs(o.at - t) < o.width / 2 - 0.1,
            )
          );
        })
      )
        camera.position.copy(next);
      camera.position.y = eye;
      if (keys.current.size) invalidate();
    }
    let s = stat.current;
    Object.assign(metrics, {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      textures: gl.info.memory.textures,
    });
    if (dt > 0.45) {
      s.time = s.n = 0;
      return;
    }
    s.n++;
    s.time += dt;
    if (s.n >= 24) {
      metrics.fps = Math.round(s.n / s.time);
      metrics.ms = Math.round((1000 * s.time) / s.n);
      s.time = s.n = 0;
      s.slow = metrics.fps < 22 ? s.slow + 1 : 0;
      if (s.slow >= 2 && !low) {
        s.slow = 0;
        set({ quality: q === "Ultra" ? "Balanced" : "Performance" });
        say("Reduced quality for smoother navigation");
      }
    }
  });
  let light = useMemo(() => new T.Object3D(), []);
  light.position.set(c[0], 0, c[1]);
  return (
    <>
      <hemisphereLight
        intensity={ambient * 0.031}
        color="#fffaf4"
        groundColor="#ced9e8"
      />
      <primitive object={light} />
      <directionalLight
        position={[c[0] - 6, 13, c[1] + 5]}
        target={light}
        intensity={sun * 0.031}
        color="#fff4df"
        castShadow={!low}
        shadow-mapSize={[
          q === "Ultra" ? 2048 : 1024,
          q === "Ultra" ? 2048 : 1024,
        ]}
        shadow-normalBias={0.022}
        shadow-bias={-0.0002}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={span * 4 + 30}
      />
      <mesh
        rotation-x={-Math.PI / 2}
        position={[c[0], -0.146, c[1]]}
        receiveShadow
      >
        <planeGeometry args={[span * 4, span * 4]} />
        <shadowMaterial transparent opacity={0.17} />
      </mesh>
      <primitive
        object={model}
        onClick={(e: any) => {
          if (e.delta < 5) {
            e.stopPropagation();
            select(e.object.userData.ids[e.instanceId]);
          }
        }}
      />
      {!walk && (
        <OrbitControls
          ref={controls}
          target={target}
          makeDefault
          maxPolarAngle={Math.PI * 0.493}
          enableDamping={false}
        />
      )}
    </>
  );
}
export function Viewport() {
  let { camera, quality } = useStudio();
  return (
    <Canvas
      key={["Perspective", "Walk"].includes(camera) ? "p" : "o"}
      orthographic={!["Perspective", "Walk"].includes(camera)}
      camera={{ near: 0.01, far: 5000, fov: 42 }}
      shadows={quality !== "Performance" ? "soft" : false}
      frameloop="demand"
      gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = T.NoToneMapping;
      }}
      onPointerMissed={() => select("")}
    >
      <Scene />
    </Canvas>
  );
}
