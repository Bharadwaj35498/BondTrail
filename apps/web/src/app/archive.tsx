"use client";
import { ArchiveScene } from "./archive-scene";
import { useCallback, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Library,
  ChartSpline,
  Files,
  Folders,
  FolderOpen,
} from "lucide-react";
import Link from "next/link";
import s from "./home.module.css";
import { useCarouselNavigation } from "./use-carousel-navigation";
import { Ripples } from "./ripples";

const views = [
  ["Explore the archive", "#tools", "HERO_Archive", FolderOpen],
  ["Find a company", "/search", "directory", Library],
  [
    "Compare dates on a timeline",
    "/company/5d7c1033a2b79a1f561ae8fb?view=timeline",
    "timeline",
    ChartSpline,
  ],
  ["Check the original sources", "/data", "sources", Files],
  ["Open your investigations", "/investigations", "investigations", Folders],
] as const;
const models = views.map((v) => v[2]);

export function Archive() {
  const [turn, setTurn] = useState(0);
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const next = useCallback(() => setTurn((n) => n + 1), []);
  const prev = useCallback(() => setTurn((n) => n - 1), []);
  useCarouselNavigation(next, prev, ref);
  const step = ((turn % views.length) + views.length) % views.length;
  const [title, href, model, Icon] = views[step];
  return (
    <figure
      ref={ref}
      className={s.archive}
      aria-label="Archive tour"
      aria-roledescription="carousel"
      aria-description="Use the left and right arrow keys, scroll over the model or swipe horizontally to choose a research tool."
      data-index={step}
      data-last={views.length - 1}
      data-model={model}
    >
      <Ripples />
      <div
        className={s.stage}
        title="Scroll or drag to explore the archive"
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) {
            start.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={() => (start.current = null)}
        onPointerUp={(e) => {
          const from = start.current;
          start.current = null;
          if (!from) return;
          const dx = e.clientX - from.x,
            dy = e.clientY - from.y;
          if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.4)
            (dx < 0 ? next : prev)();
        }}
      >
        <div className={s.poster} aria-hidden="true">
          {step !== 0 && <Icon strokeWidth={1.1} />}
        </div>
        <ArchiveScene
          turn={turn}
          models={models}
          paused={paused}
          onPause={() => setPaused(!paused)}
        />
      </div>
      <figcaption>
        <button aria-label="Previous archive view" onClick={prev}>
          <ArrowLeft size={18} />
        </button>
        <div aria-live="polite" aria-atomic="true">
          <Link key={model} href={href}>
            {title} <ArrowUpRight size={15} />
          </Link>
          <div className={s.ticks}>
            {views.map(([name], i) => (
              <button
                key={name}
                aria-label={"Show " + name}
                aria-pressed={step === i}
                onClick={() => {
                  let d = i - step;
                  if (Math.abs(d) > 2) d -= Math.sign(d) * views.length;
                  setTurn(turn + d);
                }}
              />
            ))}
          </div>
        </div>
        <button aria-label="Next archive view" onClick={next}>
          <ArrowRight size={18} />
        </button>
      </figcaption>
    </figure>
  );
}
