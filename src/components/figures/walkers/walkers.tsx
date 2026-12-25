"use client";

import React from "react";
import { preload } from "react-dom";
import Image from "next/image";
import { PauseIcon, PlayIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHeroVisible } from "@/lib/intro";
import { openEntry } from "@/lib/open-entry";
import { PACE } from "./gait";
import { createWalkers, FIGURE_COUNT } from "./renderer";
import { PLATE, WALKERS } from "./walkers-data";

/** The hero's paper, matching its background colour. */
const PAPER = [247 / 255, 247 / 255, 245 / 255] as const;
/** How long the detector stays on one figure. */
const DWELL = 3600;
const ENTER = 2100;
const TICK = 14;

/** What each figure in the plate points at, left to right. */
const WORK = [
  { id: "whispr-hallucinations", title: "Whisper Hallucinations", section: "Research" },
  { id: "sentence-embeddings", title: "Multilingual Embeddings", section: "Research" },
  { id: "petct-robust-seg", title: "PET/CT Segmentation", section: "Research" },
  { id: "wearable-prescreening", title: "Wearable Pre-screening", section: "Research" },
  { id: "vln", title: "Vision-Language Navigation", section: "Other Projects" },
];

const calmQuery = "(prefers-reduced-motion: reduce)";
const subscribeCalm = (listener: () => void) => {
  const mq = window.matchMedia(calmQuery);
  mq.addEventListener("change", listener);
  return () => mq.removeEventListener("change", listener);
};
const useCalm = () => React.useSyncExternalStore(subscribeCalm, () => window.matchMedia(calmQuery).matches, () => false);

/**
 * The foreground plate, walking. The five figures assemble out of noise, then
 * stroll along a ruled axis while a detector box moves from one to the next and
 * names a piece of work. Each figure is a link that opens that work below.
 *
 * With reduced motion, or without WebGL2, the printed still is shown instead
 * and the links work the same.
 */
export const Walkers: React.FC = () => {
  // Fetched while the intro plays, so the figures are ready when it lifts.
  preload("/walkers.png", { as: "image" });
  const visible = useHeroVisible();
  const calm = useCalm();
  const [failed, setFailed] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const [settled, setSettled] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [held, setHeld] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement>(null);
  const plateRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const ticksRef = React.useRef<HTMLDivElement>(null);
  const pausedRef = React.useRef(false);

  const still = calm || failed;
  const boxed = settled || still;

  React.useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // The detector's round. It waits while someone is pointing at a figure.
  React.useEffect(() => {
    if (!boxed || held || paused || calm) return undefined;
    const next = window.setInterval(() => setActive((i) => (i + 1) % FIGURE_COUNT), DWELL);
    return () => window.clearInterval(next);
  }, [boxed, held, paused, calm]);

  React.useEffect(() => {
    if (!visible || still) return undefined;
    const stage = stageRef.current;
    const plate = plateRef.current;
    const canvas = canvasRef.current;
    if (!stage || !plate || !canvas) return undefined;

    let frame = 0;
    let gone = false;
    let onScreen = true;
    let walkers: ReturnType<typeof createWalkers> | null = null;
    let scale = 1;
    let start = 0;
    let last = 0;
    let walked = 0;
    let speed = 0;
    let scrolled = window.scrollY;
    let entered = false;
    const mouse = { x: 0, y: 0, on: false, strength: 0 };
    const look = new Float32Array(FIGURE_COUNT);

    const place = () => {
      if (!walkers) return;
      const box = stage.getBoundingClientRect();
      const inner = plate.getBoundingClientRect();
      scale = inner.width / PLATE.width;
      walkers.place({
        width: box.width,
        height: box.height,
        left: inner.left - box.left,
        top: inner.top - box.top,
        scale,
      });
    };

    const tick = (now: number) => {
      frame = 0;
      if (!walkers || !onScreen) return;
      if (!start) start = last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const enter = Math.min(1, (now - start) / ENTER);
      if (enter === 1 && !entered) {
        entered = true;
        setSettled(true);
      }

      // Ease in and out of a pause, and hurry a little while the page scrolls.
      speed += ((pausedRef.current ? 0 : 1) - speed) * Math.min(1, dt * 5);
      if (pausedRef.current && speed < 0.01) speed = 0;
      const y = window.scrollY;
      const push = pausedRef.current ? 0 : Math.min(40, Math.abs(y - scrolled)) * 0.5;
      scrolled = y;
      walked += PACE * dt * speed + push;

      const inner = plate.getBoundingClientRect();
      const px = (mouse.x - inner.left) / scale;
      const py = (mouse.y - inner.top) / scale;
      mouse.strength += ((mouse.on ? 1 : 0) - mouse.strength) * Math.min(1, dt * 6);
      WALKERS.forEach((w, i) => {
        // Heads turn towards the pointer, only as far as a neck would.
        const dx = Math.max(120, px - w.neck[0]);
        const want = mouse.on ? Math.max(-0.16, Math.min(0.13, Math.atan2(py - (w.neck[1] - 80), dx) * 0.22)) : 0;
        look[i] += (want - look[i]) * Math.min(1, dt * 4);
      });

      walkers.draw({ walked, time: (now - start) / 1000, enter, pointer: [px, py, mouse.strength], look });
      if (ticksRef.current) {
        ticksRef.current.style.transform = `translate3d(${-((walked * scale) % (TICK * 5))}px,0,0)`;
      }
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      if (!frame && onScreen && walkers) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const texture = new window.Image();
    texture.src = "/walkers.png";
    texture
      .decode()
      .then(() => {
        if (gone) return;
        walkers = createWalkers(canvas, texture, PAPER);
        place();
        run();
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });

    const sizes = new ResizeObserver(place);
    sizes.observe(stage);
    sizes.observe(plate);
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    sight.observe(stage);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.on = true;
    };
    const onLeave = () => {
      mouse.on = false;
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      setFailed(true);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      walkers?.destroy();
    };
  }, [visible, still]);

  const [x0, , x1] = WALKERS[active].box;
  const middle = (x0 + x1) / 2 / PLATE.width;

  return (
    <>
      {/* On a phone the plate is wider than the screen and glides along to
          whichever figure is boxed. */}
      <div
        ref={stageRef}
        className="walkers-stage pointer-events-none absolute inset-y-0 left-0 z-10"
        style={{ "--at": middle } as React.CSSProperties}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={cn("absolute inset-0 h-full w-full", still && "hidden")}
        />
        <div ref={plateRef} className="walkers-plate absolute bottom-5 left-1/2 -translate-x-1/2">
          <Image
            src="/evolution-plate.png"
            alt=""
            width={PLATE.width}
            height={PLATE.height}
            priority
            className={cn("walkers-still block h-auto w-full select-none", still && "is-shown")}
          />

          <ul aria-label="Selected work" className="absolute inset-0">
            {WORK.map((work, i) => {
              const [left, top, right, bottom] = WALKERS[i].box;
              const on = boxed && i === active;
              return (
                <li key={work.id}>
                  <a
                    href={`#${work.id}`}
                    data-on={on}
                    onClick={(e) => {
                      e.preventDefault();
                      // Keeps the smooth-scroll library from also following the link.
                      e.stopPropagation();
                      setActive(i);
                      openEntry(work.id);
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "touch") return;
                      setActive(i);
                      setHeld(true);
                    }}
                    onPointerLeave={() => setHeld(false)}
                    onFocus={() => {
                      setActive(i);
                      setHeld(true);
                    }}
                    onBlur={() => setHeld(false)}
                    className="detector pointer-events-auto absolute block"
                    style={{
                      left: `${((left - 14) / PLATE.width) * 100}%`,
                      top: `${((top - 22) / PLATE.height) * 100}%`,
                      width: `${((right - left + 28) / PLATE.width) * 100}%`,
                      height: `${((bottom - top + 26) / PLATE.height) * 100}%`,
                    }}
                  >
                    <span aria-hidden="true" className="detector-corners" />
                    <span className={cn("detector-label", i >= 3 && "is-right")}>
                      <span className="text-foreground/55">Fig. {i + 1}</span> {work.title}{" "}
                      <span aria-hidden="true">↓</span>
                      <span className="sr-only">, open in {work.section}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* The axis they walk on. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-5 overflow-hidden border-t border-foreground/60">
        <div
          ref={ticksRef}
          className="absolute top-0 left-0 h-full will-change-transform"
          style={{
            width: `calc(100% + ${TICK * 5}px)`,
            backgroundImage:
              "linear-gradient(to right, oklch(0.145 0 0 / 0.6) 1px, transparent 1px), linear-gradient(to right, oklch(0.145 0 0 / 0.35) 1px, transparent 1px)",
            backgroundSize: `${TICK * 5}px 9px, ${TICK}px 5px`,
            backgroundRepeat: "repeat-x",
          }}
        />
      </div>

      {!still && (
        <button
          type="button"
          data-paused={paused}
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play the hero animation" : "Pause the hero animation"}
          className="absolute top-6 right-4 z-20 flex size-9 items-center justify-center text-foreground/60 transition-colors hover:text-foreground md:right-8 lg:right-14"
        >
          {paused ? <PlayIcon className="size-3.5" /> : <PauseIcon className="size-3.5" />}
        </button>
      )}
    </>
  );
};
