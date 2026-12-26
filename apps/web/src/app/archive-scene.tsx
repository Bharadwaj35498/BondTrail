"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { smoothOscillation, WHEEL_TURN_DURATION } from "./aniq-motion";

type Controls = {
  turn: (index: number) => void;
  pause: (value: boolean) => void;
};

export function ArchiveScene({
  turn,
  models,
  paused,
  onPause,
}: {
  turn: number;
  models: string[];
  paused: boolean;
  onPause: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<Controls | null>(null);
  const latest = useRef(turn);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    latest.current = turn;
    controls.current?.turn(turn);
  }, [turn]);
  useEffect(() => controls.current?.pause(paused), [paused]);
  useEffect(() => {
    const el = canvas.current!;
    let disposed = false,
      release = () => {};
    async function setup() {
      const context = el.getContext("webgl2", { alpha: true, antialias: true });
      if (!context) return;
      const [T, { GLTFLoader }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
      ]);
      if (disposed) return;
      const loader = new GLTFLoader();
      const assets = await Promise.all(
        ["/archive.glb", "/tools.glb"].map((url) => loader.loadAsync(url)),
      );
      function clean() {
        for (const asset of assets)
          asset.scene.traverse((o) => {
            if (o instanceof T.Mesh) {
              o.geometry.dispose();
              for (const m of [o.material].flat()) m.dispose();
            }
          });
      }
      if (disposed) {
        clean();
        return;
      }
      const renderer = new T.WebGLRenderer({
        canvas: el,
        context,
        alpha: true,
        antialias: true,
      });
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(
        -2.65,
        2.65,
        2.23,
        -2.23,
        0.1,
        40,
      );
      camera.position.z = 12;
      const key = new T.DirectionalLight(0xfff9ee, 2.15);
      key.position.set(-3, 5, 4);
      scene.add(key, new T.HemisphereLight(0xfff9ee, 0xffca6a, 1.35));
      const slots = models.map((name, i) => {
        const asset = assets[i ? 1 : 0];
        const model = asset.scene.getObjectByName(name)!;
        const slot = new T.Group();
        const pivot = new T.Group();
        scene.add(slot);
        slot.add(pivot);
        // Keep the source hierarchy for animated tracks. Render one instance per wheel position.
        const copy = model.clone(true);
        copy.position.set(0, i ? 0 : -0.33, 0);
        pivot.add(copy);
        if (!i) pivot.quaternion.copy(asset.cameras[0].quaternion).invert();
        const mixer = new T.AnimationMixer(copy);
        for (const clip of asset.animations) {
          const tracks = clip.tracks.filter((t) =>
            copy.getObjectByName(t.name.split(".")[0]),
          );
          if (tracks.length)
            mixer
              .clipAction(new T.AnimationClip(clip.name, clip.duration, tracks))
              .play();
        }
        return { slot, mixer };
      });
      const pieces = Array.from({ length: 6 }, (_, i) => {
        const geometry =
          i % 2
            ? new T.TorusGeometry(0.095, 0.026, 10, 32)
            : new T.OctahedronGeometry(0.105);
        const mesh = new T.Mesh(
          geometry,
          new T.MeshStandardMaterial({
            color: [0xffca6a, 0xfdb6b7, 0xfff9ee][i % 3],
            roughness: 0.32,
            metalness: 0.18,
          }),
        );
        scene.add(mesh);
        return mesh;
      });
      const motion = matchMedia("(prefers-reduced-motion: reduce)");
      let position = latest.current,
        from = position,
        target = position,
        started = 0,
        time = 0,
        last = 0,
        frame = 0,
        visible = true,
        still = false;
      const angle = (2 * Math.PI) / models.length;
      function draw(now: number) {
        frame = 0;
        if (disposed || !visible || document.hidden) return;
        const moving = !motion.matches && !still;
        const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
        last = now;
        if (moving) time += dt;
        const t = moving
          ? Math.min(
              1,
              Math.max(0, (now - started) / (1000 * WHEEL_TURN_DURATION)),
            )
          : 1;
        const eased = t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3;
        position = from + (target - from) * eased;
        const float = !motion.matches
          ? Math.cos(Math.PI * smoothOscillation(time, 0.38))
          : 0;
        slots.forEach(({ slot, mixer }, i) => {
          const a = (i - position) * angle;
          const front = Math.cos(a);
          // Shrink cards behind the wheel before they reach the edge of the viewport.
          slot.visible = front > 0.33;
          if (!slot.visible) return;
          slot.position.set(
            4.1 * Math.sin(a),
            3.2 * (front - 1) + 0.058 * float,
            2 * (front - 1),
          );
          slot.rotation.set(
            0.016 * float,
            0.32 * Math.sin(a),
            -0.65 * Math.sin(a),
          );
          slot.scale.setScalar(
            (i ? 1.1 : 1) * T.MathUtils.smoothstep(front, 0.33, 0.94),
          );
          mixer.setTime(motion.matches ? 1.55 : time % 3.95);
        });
        pieces.forEach((mesh, i) => {
          const a = (i * Math.PI) / 3 + 0.12 + 0.07 * float;
          mesh.position.set(
            2.27 * Math.cos(a),
            1.86 * Math.sin(a) + 0.09 * Math.sin(time * 1.5 + i),
            -0.4,
          );
          mesh.rotation.set(time * 0.54 + i, 0.64 * time + i, a);
        });
        renderer.render(scene, camera);
        if (moving) frame = requestAnimationFrame(draw);
      }
      function refresh() {
        cancelAnimationFrame(frame);
        last = 0;
        draw(performance.now());
      }
      function resize() {
        const w = Math.max(
          1,
          Math.min(
            1200,
            Math.round(el.clientWidth * Math.min(devicePixelRatio, 2)),
          ),
        );
        renderer.setSize(w, Math.round(w / 1.19), false);
        refresh();
      }
      const observer = new ResizeObserver(resize);
      const viewport = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        refresh();
      });
      function lose() {
        visible = false;
        cancelAnimationFrame(frame);
        setReady(false);
      }
      release = () => {
        cancelAnimationFrame(frame);
        controls.current = null;
        observer.disconnect();
        viewport.disconnect();
        el.removeEventListener("webglcontextlost", lose);
        motion.removeEventListener("change", refresh);
        document.removeEventListener("visibilitychange", refresh);
        for (const { mixer } of slots) mixer.stopAllAction();
        for (const m of pieces) {
          m.geometry.dispose();
          m.material.dispose();
        }
        clean();
        renderer.dispose();
      };
      controls.current = {
        turn(index) {
          from = position;
          target = index;
          started = performance.now();
          if (still) time = 1.55;
          refresh();
        },
        pause(value) {
          still = value;
          if (value) from = target;
          refresh();
        },
      };
      observer.observe(el);
      viewport.observe(el);
      motion.addEventListener("change", refresh);
      document.addEventListener("visibilitychange", refresh);
      el.addEventListener("webglcontextlost", lose);
      resize();
      setReady(true);
    }
    setup().catch(() => {
      if (!disposed) setReady(false);
    });
    return () => {
      disposed = true;
      release();
    };
  }, [models]);
  return (
    <>
      <canvas aria-hidden="true" ref={canvas} data-ready={ready} />
      {ready && (
        <button
          title={paused ? "Play animation" : "Pause animation"}
          aria-label={paused ? "Play animation" : "Pause animation"}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onPause}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
    </>
  );
}
