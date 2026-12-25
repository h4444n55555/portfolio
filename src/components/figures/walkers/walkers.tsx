"use client";

import React from "react";
import { preload } from "react-dom";
import Image from "next/image";
import { PauseIcon, PlayIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHeroVisible } from "@/lib/intro";
import { PACE } from "./gait";
import { createWalkers } from "./renderer";
import { PLATE } from "./walkers-data";

const ENTER = 2100;
/** Space between marks on the line they walk along. */
const TICK = 70;

const calmQuery = "(prefers-reduced-motion: reduce)";
const subscribeCalm = (listener: () => void) => {
  const mq = window.matchMedia(calmQuery);
  mq.addEventListener("change", listener);
  return () => mq.removeEventListener("change", listener);
};
const useCalm = () => React.useSyncExternalStore(subscribeCalm, () => window.matchMedia(calmQuery).matches, () => false);

/**
 * The foreground plate, walking. The five figures assemble out of loose dots,
 * then stroll along the hero's bottom line. With reduced motion, or without
 * WebGL2, the printed still is shown instead.
 */
export const Walkers: React.FC = () => {
  // Fetched while the intro plays, so the figures are ready when it lifts.
  preload("/walkers.png", { as: "image" });
  const visible = useHeroVisible();
  const calm = useCalm();
  const [failed, setFailed] = React.useState(false);
  const [paused, setPaused] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement>(null);
  const plateRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const ticksRef = React.useRef<HTMLDivElement>(null);
  const pausedRef = React.useRef(false);

  const still = calm || failed;

  React.useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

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
    const mouse = { x: 0, y: 0, on: false, strength: 0 };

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

      // Ease in and out of a pause.
      speed += ((pausedRef.current ? 0 : 1) - speed) * Math.min(1, dt * 5);
      if (pausedRef.current && speed < 0.01) speed = 0;
      walked += PACE * dt * speed;

      const inner = plate.getBoundingClientRect();
      mouse.strength += ((mouse.on ? 1 : 0) - mouse.strength) * Math.min(1, dt * 6);
      walkers.draw({
        walked,
        enter: Math.min(1, (now - start) / ENTER),
        pointer: [(mouse.x - inner.left) / scale, (mouse.y - inner.top) / scale, mouse.strength],
      });
      if (ticksRef.current) {
        ticksRef.current.style.transform = `translate3d(${-((walked * scale) % TICK)}px,0,0)`;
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
        walkers = createWalkers(canvas, texture);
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

  return (
    <>
      <div ref={stageRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
        <canvas ref={canvasRef} className={cn("absolute inset-0 h-full w-full", still && "hidden")} />
        <div ref={plateRef} className="walkers-plate absolute bottom-2 left-1/2 -translate-x-1/2">
          <Image
            src="/evolution-plate.png"
            alt=""
            width={PLATE.width}
            height={PLATE.height}
            priority
            className={cn("walkers-still block h-auto w-full select-none", still && "is-shown")}
          />
        </div>
      </div>

      {/* The line they walk along. Its marks pass at the pace of their feet. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 overflow-hidden border-t border-foreground/30">
        <div
          ref={ticksRef}
          className="absolute top-0 left-0 h-1 will-change-transform"
          style={{
            width: `calc(100% + ${TICK}px)`,
            backgroundImage: "linear-gradient(to right, oklch(0.145 0 0 / 0.3) 1px, transparent 1px)",
            backgroundSize: `${TICK}px 100%`,
          }}
        />
      </div>

      {!still && (
        <button
          type="button"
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
