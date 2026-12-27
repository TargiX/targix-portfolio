"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ROOMS, STOPS, type StopId } from "./stops";
import styles from "./story.module.css";

type Mode = "loading" | "live" | "still";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Holds each product for a while, then moves on. */
function eased(progress: number) {
  const whole = Math.floor(progress);
  const t = clamp01((progress - whole - 0.24) / 0.52);
  return whole + t * t * (3 - 2 * t);
}

/**
 * One studio behind the whole home page. Sections marked data-stop say what
 * stands in front; the last one, data-evening, brings the stack back together.
 */
export function Story({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLParagraphElement>(null);
  const keep = useRef<StopId | null>(null);
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [forcedStill, setForcedStill] = useState(false);

  useEffect(() => {
    const wrap = root.current;
    const stage = host.current;
    if (!wrap || !stage) return;
    let cancelled = false;
    let cleanup = () => {};

    async function begin() {
      if (!wrap || !stage) return;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (calm || forcedStill || !document.createElement("canvas").getContext("webgl2")) {
        setMode("still");
        return;
      }
      const { Studio, loadStudio } = await import("./studio");
      const assets = await loadStudio();
      if (cancelled) return;

      const stops = [...wrap.querySelectorAll<HTMLElement>("[data-stop]")];
      const evening = wrap.querySelector<HTMLElement>("[data-evening]");
      const cover = wrap.querySelector<HTMLElement>("[data-cover]");
      let raw = 0;

      const studio = new Studio(stage, assets, {
        onHover: (stop, x, y) => {
          const label = name.current;
          wrap.style.cursor = stop ? "pointer" : "";
          if (!label) return;
          const stacked = raw < 0.4 || raw > STOPS.length + 0.6;
          label.textContent = stop && stacked ? (STOPS.find((item) => item.id === stop)?.title ?? "") : "";
          label.style.transform = `translate(${x + 16}px, ${y + 18}px)`;
        },
        onTooSlow: () => {
          // the still page is shorter: stay with the product being read
          keep.current = raw > 0.5 && raw <= STOPS.length ? STOPS[Math.round(raw) - 1].id : null;
          setForcedStill(true);
        },
      });

      const measure = () => {
        const vh = window.innerHeight;
        const middle = vh / 2;
        // each stop is centred when its section is; between two, the scene moves
        const centres = stops.map((stop) => {
          const rect = stop.getBoundingClientRect();
          return rect.top + rect.height / 2;
        });
        let progress = 0;
        for (let i = 0; i < centres.length - 1; i++) {
          progress += clamp01((middle - centres[i]) / (centres[i + 1] - centres[i]));
        }
        let value = eased(progress);
        const top = evening?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY;
        const coverTop = cover ? cover.getBoundingClientRect().top / vh : 1;
        const night = clamp01((vh * 0.95 - top) / (vh * 0.75));
        if (night > 0) value = STOPS.length + night;
        // out of sight, the room is made ready for whichever end comes next
        const body = cover?.getBoundingClientRect();
        const hidden = body !== undefined && body.top <= 0 && body.bottom >= vh;
        if (hidden) {
          value = body.top + body.height / 2 < middle ? STOPS.length + Math.max(night, 0.6) : STOPS.length;
          studio.jump(value);
        } else if (night > 0) {
          value = STOPS.length + Math.max(night, 0.6);
        }
        raw = value;
        studio.setStage(value);
        // words leave before the glass crosses them, and before they reach the menu
        stops.forEach((stop, i) => {
          const copy = stop.querySelector<HTMLElement>("[data-text]");
          if (!copy) return;
          const leaving = i === stops.length - 1 ? clamp01((coverTop - 0.7) / 0.18) : 1;
          const shown = (1 - clamp01((Math.abs(progress - i) - 0.16) / 0.12)) * leaving;
          copy.style.opacity = shown.toFixed(3);
          copy.style.pointerEvents = shown < 0.3 ? "none" : "";
        });

        // nothing to draw while the page body covers the room
        document.documentElement.dataset.evening = body !== undefined && body.bottom < 34 ? "true" : "false";
        const under = body !== undefined && body.top <= 56 && body.bottom >= 40;
        document.documentElement.dataset.nav = under ? "solid" : "clear";
        document.documentElement.dataset.words = ROOMS[Math.round(Math.min(value, STOPS.length))].words;
        if (hidden || document.hidden) studio.stop();
        else studio.start();
        return value;
      };

      const goTo = (stop: StopId) => {
        if (stop === "phosphene" && Math.round(raw) === 2) {
          router.push("/lab/exploded");
          return;
        }
        document.getElementById(stop)?.scrollIntoView({ behavior: "smooth", block: "center" });
      };

      const free = (target: EventTarget | null) =>
        target instanceof Element && !target.closest("a, button, input, textarea, [data-cover], nav, [data-text]");
      let grab: { x: number; y: number; moved: boolean } | null = null;
      const onDown = (event: PointerEvent) => {
        if (event.button === 0 && free(event.target)) grab = { x: event.clientX, y: event.clientY, moved: false };
      };
      const onSelect = (event: Event) => {
        if (grab) event.preventDefault(); // pulling the stack must not paint the words
      };
      const onMove = (event: PointerEvent) => {
        studio.setLight((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
        if (grab) {
          const dx = event.clientX - grab.x;
          const dy = event.pointerType === "touch" ? 0 : event.clientY - grab.y;
          if (Math.hypot(dx, dy) > 5) grab.moved = true;
          if (grab.moved) {
            studio.leave();
            studio.drag(dx, dy, true);
            wrap.style.cursor = "grabbing";
          }
        } else if (event.pointerType !== "touch") {
          if (free(event.target)) studio.pick(event.clientX, event.clientY);
          else studio.leave();
        }
      };
      const onUp = (event: PointerEvent) => {
        if (!grab) return;
        const { moved } = grab;
        grab = null;
        studio.drag(0, 0, false);
        wrap.style.cursor = "";
        if (moved || event.type === "pointercancel") return;
        const stop = studio.pick(event.clientX, event.clientY);
        if (event.pointerType === "touch") studio.leave();
        if (stop) goTo(stop);
      };

      const sizer = new ResizeObserver(() => {
        studio.resize();
        measure();
      });
      sizer.observe(stage);
      const words = stops.slice(1).map((stop) => stop.querySelector<HTMLElement>("[data-text]"));
      const reader = new ResizeObserver(() => studio.setWords(words.map((copy) => copy?.offsetHeight ?? 0)));
      for (const copy of words) if (copy) reader.observe(copy);
      window.addEventListener("scroll", measure, { passive: true });
      document.addEventListener("visibilitychange", measure);
      document.addEventListener("selectstart", onSelect);
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      studio.jump(measure());
      setMode("live");

      cleanup = () => {
        sizer.disconnect();
        reader.disconnect();
        window.removeEventListener("scroll", measure);
        document.removeEventListener("visibilitychange", measure);
        document.removeEventListener("selectstart", onSelect);
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        delete document.documentElement.dataset.evening;
        delete document.documentElement.dataset.nav;
        delete document.documentElement.dataset.words;
        for (const stop of stops) stop.querySelector<HTMLElement>("[data-text]")?.removeAttribute("style");
        studio.dispose();
      };
    }

    begin().catch((error) => {
      console.error("[story]", error);
      if (!cancelled) setMode("still");
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [forcedStill, router]);

  useEffect(() => {
    if (mode !== "still" || !keep.current) return;
    document.getElementById(keep.current)?.scrollIntoView({ block: "center" });
    keep.current = null;
  }, [mode]);

  return (
    <div ref={root} className={styles.root} data-mode={mode}>
      <div ref={host} className={styles.stage} aria-hidden="true" />
      {children}
      <p ref={name} className={styles.name} aria-hidden="true" />
    </div>
  );
}
