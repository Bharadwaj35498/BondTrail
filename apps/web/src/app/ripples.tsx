"use client";
import { useEffect, useRef } from "react";
import s from "./home.module.css";

// A transparent ripple surface leaves the search form and page scrolling native.
export function Ripples() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!,
      hero = el.closest("section")!,
      ctx = el.getContext("2d");
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = -200;
    const drops: { x: number; y: number; at: number }[] = [];
    function resize() {
      el.width = el.clientWidth;
      el.height = el.clientHeight;
    }
    function paint(now: number) {
      frame = 0;
      ctx!.clearRect(0, 0, el.width, el.height);
      while (drops.length && now - drops[0].at > 1100) drops.shift();
      if (!drops.length || reduce.matches) return;
      const tone = getComputedStyle(el).color;
      for (const d of drops) {
        const t = Math.max(0, (now - d.at) / 1100);
        const r = 9 + Math.min(154, el.width * 0.24) * (1 - (1 - t) ** 2);
        const grad = ctx!.createRadialGradient(d.x, d.y, 0, d.x, d.y, r);
        for (const stop of [0, 0.61, 0.76, 0.89, 1])
          grad.addColorStop(stop, "transparent");
        for (const stop of [0.7, 0.83, 0.95]) grad.addColorStop(stop, tone);
        ctx!.globalAlpha = 0.19 * (1 - t) ** 2;
        ctx!.fillStyle = grad;
        ctx!.fillRect(d.x - r, d.y - r, r * 2, r * 2);
      }
      frame = requestAnimationFrame(paint);
    }
    function drop(e: PointerEvent) {
      const now = performance.now();
      if (
        reduce.matches ||
        (e.pointerType === "touch" && e.type === "pointermove") ||
        (e.type === "pointermove" && now - last < 120)
      )
        return;
      const rect = el.getBoundingClientRect();
      last = now;
      drops.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        at: now,
      });
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    hero.addEventListener("pointermove", drop);
    hero.addEventListener("pointerdown", drop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hero.removeEventListener("pointermove", drop);
      hero.removeEventListener("pointerdown", drop);
    };
  }, []);
  return <canvas ref={canvas} className={s.water} aria-hidden="true" />;
}
