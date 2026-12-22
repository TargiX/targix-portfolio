"use client";

import { useEffect, useRef, useState } from "react";

import type { FrontHit } from "./draw-card";
import styles from "./exploded.module.css";
import { LAYERS } from "./layers";

const CONTROLS: { hit: FrontHit; label: string; status: string }[] = [
  { hit: "copy", label: "Copy the prompt into the composer", status: "In Phosphene, this puts the prompt back in the composer." },
  { hit: "menu", label: "Card actions", status: "" },
  { hit: "regenerate", label: "Regenerate", status: "Generating. The wait stays on the card." },
  { hit: "reuse", label: "Reuse setup", status: "In Phosphene, this loads the prompt, model and settings into the composer." },
  { hit: "reference", label: "Use as reference", status: "In Phosphene, this starts an empty prompt with the picture attached." },
];

const STATUS: Partial<Record<FrontHit, string>> = {
  ...Object.fromEntries(CONTROLS.map((control) => [control.hit, control.status])),
  "next-frame": "Generating the next frame on the same card.",
  remove: "Removed, then put back so you can keep going.",
  cancel: "Cancelled. The last result is back.",
};

type Mode = "loading" | "live" | "still";

/** Holds each stage for a while, then moves on: scroll position → stage. */
function stageFor(progress: number) {
  const whole = Math.floor(progress);
  const t = Math.min(1, Math.max(0, (progress - whole - 0.22) / 0.56));
  return whole + t * t * (3 - 2 * t);
}

export function ExplodedCard({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stageHost = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const run = useRef<((hit: FrontHit) => void) | null>(null);
  const focusHit = useRef<((hit: FrontHit | null) => void) | null>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [status, setStatus] = useState("");
  const [forcedStill, setForcedStill] = useState(false);

  useEffect(() => {
    const host = stageHost.current;
    const wrap = root.current;
    if (!host || !wrap) return;

    let cancelled = false;
    let cleanup = () => {};
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

    async function begin() {
      const draw = await import("./draw-card");
      const image = await draw.loadCardAssets();
      if (cancelled || !host || !wrap) return;

      const still = () => {
        wrap.querySelectorAll<HTMLElement>("[data-layer]").forEach((section) => {
          const slot = section.querySelector<HTMLElement>("[data-still]");
          const id = section.dataset.layer as (typeof LAYERS)[number]["id"];
          if (!slot || slot.childElementCount) return;
          const { canvas, ctx } = draw.makeCanvas(2);
          if (id === "shipped") draw.drawFrontStill(ctx, image);
          else draw.drawSheet(ctx, id, image);
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", LAYERS.find((layer) => layer.id === id)?.name ?? "");
          slot.appendChild(canvas);
        });
        setMode("still");
      };

      if (calm.matches || forcedStill || !document.createElement("canvas").getContext("webgl2")) {
        still();
        return;
      }

      const { ExplodedScene, STAGES } = await import("./scene");
      if (cancelled) return;
      const scene = new ExplodedScene(host, image, {
        onHover: (hit) => {
          wrap.style.cursor = hit ? "pointer" : "";
        },
        onAction: (hit) => setStatus(STATUS[hit] ?? ""),
        onLabels: (points, opacity) => {
          const box = labels.current;
          if (!box) return;
          box.style.opacity = String(opacity);
          box.style.visibility = opacity > 0.05 ? "visible" : "hidden";
          // names step down towards the back, so no leader crosses another name
          const last = points[points.length - 1];
          const step = Math.min(23, (last.y - 54) / (points.length - 1));
          points.forEach((point, i) => {
            const label = box.children[i] as HTMLElement | undefined;
            if (!label) return;
            const row = last.y - 34 - (points.length - 1 - i) * step;
            label.style.transform = `translate(${point.x.toFixed(1)}px, ${row.toFixed(1)}px)`;
            label.style.setProperty("--leader", `${Math.max(16, point.y - row - 4).toFixed(1)}px`);
          });
        },
        onTooSlow: () => setForcedStill(true),
      });
      run.current = (hit) => scene.run(hit);
      focusHit.current = (hit) => scene.setHover(hit);

      const onScroll = () => {
        const rect = wrap.getBoundingClientRect();
        const unit = (rect.height - window.innerHeight) / (STAGES - 1);
        scene.setStage(stageFor(Math.min(STAGES - 1, Math.max(0, -rect.top / unit))));
      };
      const onResize = () => {
        scene.resize();
        onScroll();
      };

      let grab: { x: number; y: number; moved: boolean } | null = null;
      const onDown = (event: PointerEvent) => {
        if (event.button !== 0 || (event.target as HTMLElement).closest("a, button")) return;
        grab = { x: event.clientX, y: event.clientY, moved: false };
      };
      const onMove = (event: PointerEvent) => {
        scene.setLight((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
        if (grab) {
          const dx = event.clientX - grab.x;
          const dy = event.pointerType === "touch" ? 0 : event.clientY - grab.y;
          if (Math.hypot(dx, dy) > 5) grab.moved = true;
          if (grab.moved) {
            scene.setHover(null);
            scene.drag(dx, dy, true);
            wrap.style.cursor = "grabbing";
          }
        } else if (event.pointerType !== "touch") {
          const over = (event.target as HTMLElement).closest("a, button");
          scene.setHover(over ? null : scene.hitAt(event.clientX, event.clientY));
        }
      };
      const onUp = (event: PointerEvent) => {
        if (!grab) return;
        const { moved } = grab;
        grab = null;
        scene.drag(0, 0, false);
        wrap.style.cursor = "";
        if (moved || event.type === "pointercancel") return;
        const hit = scene.hitAt(event.clientX, event.clientY);
        if (hit) scene.run(hit);
      };

      const watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? scene.start() : scene.stop()));
      watcher.observe(wrap);
      const sizer = new ResizeObserver(onResize);
      sizer.observe(host);
      window.addEventListener("scroll", onScroll, { passive: true });
      wrap.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      onScroll();
      setMode("live");

      cleanup = () => {
        watcher.disconnect();
        sizer.disconnect();
        window.removeEventListener("scroll", onScroll);
        wrap.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        run.current = null;
        focusHit.current = null;
        scene.dispose();
      };
    }

    begin().catch((error) => {
      console.error("[exploded card]", error);
      if (!cancelled) setMode("still");
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [forcedStill]);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 4200);
    return () => window.clearTimeout(timer);
  }, [status]);

  const goTo = (id: string) => {
    document.getElementById(`layer-${id}`)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div ref={root} className={styles.root} data-mode={mode}>
      <div className={styles.stage}>
        <div ref={stageHost} className={styles.canvas} aria-hidden="true" />
        <div ref={labels} className={styles.labels}>
          {LAYERS.map((layer) => (
            <div key={layer.id} className={styles.label}>
              <button type="button" onClick={() => goTo(layer.id)}>
                {layer.name}
              </button>
            </div>
          ))}
        </div>
        {mode === "live" ? (
          <div className={styles.controls} role="group" aria-label="Buttons on the card">
            {CONTROLS.map((control) => (
              <button
                key={control.hit}
                type="button"
                onFocus={() => focusHit.current?.(control.hit)}
                onBlur={() => focusHit.current?.(null)}
                onClick={() => run.current?.(control.hit)}
              >
                {control.label}
              </button>
            ))}
          </div>
        ) : null}
        <p className={styles.status} role="status" data-on={status ? "" : undefined}>
          {status}
        </p>
      </div>
      <div className={styles.story}>{children}</div>
    </div>
  );
}
