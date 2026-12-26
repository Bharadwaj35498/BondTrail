"use client";
import { useEffect, useRef, useState } from "react";
export default function ToolScene({ kind }: { kind: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);
  const replay = useRef(() => {});
  useEffect(() => {
    const el = ref.current!;
    let closed = false,
      frame = 0;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let release = () => {};
    async function setup() {
      if (!el.getContext("webgl2", { alpha: true, antialias: true })) return;
      const [T, { GLTFLoader }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
      ]);
      if (closed) return;
      const { scene, animations } = await new GLTFLoader().loadAsync(
        "/tools.glb",
      );
      const dispose = () =>
        scene.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            for (const m of [o.material].flat()) m.dispose();
          }
        });
      const model = scene.getObjectByName(kind);
      if (!model || closed) {
        dispose();
        return;
      }
      const renderer = new T.WebGLRenderer({
        canvas: el,
        alpha: true,
        antialias: true,
      });
      renderer.setSize(512, 512, false);
      for (const child of scene.children) child.visible = child === model;
      const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 30);
      camera.position.copy(model.position);
      camera.position.z += 10;
      const light = new T.DirectionalLight(0xfff5df, 2.4);
      light.position.set(-4, 6, 4);
      scene.add(light, new T.HemisphereLight(0xfff9ee, 0xffca6a, 1.3));
      const mixer = new T.AnimationMixer(scene);
      for (const clip of animations) mixer.clipAction(clip).play();
      const show = (time: number) => {
        mixer.setTime(time);
        renderer.render(scene, camera);
      };
      function play() {
        cancelAnimationFrame(frame);
        if (motion.matches) {
          show(1.7);
          return;
        }
        const start = performance.now();
        function paint(now: number) {
          const t = Math.min(3.95, Math.max(0, (now - start) / 1000));
          show(t);
          if (t < 3.95) frame = requestAnimationFrame(paint);
        }
        frame = requestAnimationFrame(paint);
      }
      const lost = () => {
        cancelAnimationFrame(frame);
        setActive(false);
      };
      replay.current = play;
      motion.addEventListener("change", play);
      el.addEventListener("webglcontextlost", lost);
      release = () => {
        cancelAnimationFrame(frame);
        motion.removeEventListener("change", play);
        el.removeEventListener("webglcontextlost", lost);
        mixer.stopAllAction();
        dispose();
        renderer.dispose();
      };
      show(0);
      setActive(true);
      play();
    }
    setup().catch(() => {
      if (!closed) setActive(false);
    });
    return () => {
      closed = true;
      release();
    };
  }, [kind]);
  return (
    <div className="tool-scene" data-active={active}>
      <canvas ref={ref} aria-hidden="true" />
      {active && (
        <button
          aria-label="Replay illustration"
          title="Replay illustration"
          onClick={() => replay.current()}
        />
      )}
    </div>
  );
}
