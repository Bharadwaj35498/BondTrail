import { useEffect, useRef, type RefObject } from "react";
import { NAVIGATION_THROTTLE_MS } from "./aniq-motion";

type NavigationCallback = () => void;

/** Turns wheel scrolling and arrow keys into next and previous calls. */
export function useCarouselNavigation(
  onNext: NavigationCallback,
  onPrev: NavigationCallback,
  target: RefObject<HTMLElement | null>,
) {
  const lastNavigationTime = useRef<number>(0);

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    let accumulated = 0,
      lastEvent = 0;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !e.cancelable) return;
      const now = Date.now();
      const delta =
        Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!delta) return;
      // Scope wheel gestures to the artwork. Let the page scroll beyond either end.
      const edge = Number(el.dataset.index);
      if (
        (delta < 0 && edge === 0) ||
        (delta > 0 && edge === Number(el.dataset.last))
      )
        return;
      e.preventDefault();
      if (now - lastNavigationTime.current < NAVIGATION_THROTTLE_MS) return;
      if (now - lastEvent > 160 || delta * accumulated < 0) accumulated = 0;
      lastEvent = now;
      accumulated += delta * (e.deltaMode === 0 ? 1 : 40);
      if (Math.abs(accumulated) < 32) return;
      accumulated = 0;
      if (delta > 0) onNext();
      else onPrev();
      lastNavigationTime.current = now;
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [onNext, onPrev, target]);

  useEffect(() => {
    const el = target.current;
    if (!el) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        e.repeat
      )
        return;
      const active = document.activeElement;
      if (active !== document.body && !el.contains(active)) return;
      if (active?.matches("input,textarea,select,[contenteditable]")) return;
      const rect = el.getBoundingClientRect();
      if (
        rect.bottom < rect.height / 2 ||
        rect.top > innerHeight - rect.height / 2
      )
        return;
      if (!el.contains(active) && !["ArrowLeft", "ArrowRight"].includes(e.key))
        return;
      switch (e.key) {
        case "ArrowRight":
        case "ArrowUp":
          onNext();
          break;
        case "ArrowLeft":
        case "ArrowDown":
          onPrev();
          break;
        default:
          return;
      }

      e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNext, onPrev, target]);
}
