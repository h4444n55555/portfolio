"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { draw, H, SCENE } from "./room";

/** The art moves at about ten frames a second, as pixel animation does. */
const FRAME_MS = 95;
/** Where the still frame sits when the visitor prefers reduced motion. */
const STILL_T = 5;

const localHour = () => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

/**
 * Hans at the desk, lit by the visitor's own local time. The page's white is
 * the wall, so this should be placed on white and at full page width.
 */
export function PixelRoom({ className }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    let cols = SCENE;
    let raf = 0;
    let last = 0;
    let seen = false;
    let fitting = 0;

    const paint = (now: number) =>
      draw(canvas, {
        cols,
        hour: localHour(),
        t: still.matches ? STILL_T : (now - start) / 1000,
      });

    // One art pixel is always a whole number of screen pixels, so it stays crisp.
    const fit = () => {
      const width = box.clientWidth;
      const dpr = window.devicePixelRatio || 1;
      const k = Math.max(1, Math.min(Math.round(3 * dpr), Math.floor((width * dpr) / SCENE)));
      cols = Math.ceil((width * dpr) / k);
      canvas.style.width = `${(cols * k) / dpr}px`;
      canvas.style.height = `${(H * k) / dpr}px`;
      box.style.height = canvas.style.height;
      paint(performance.now());
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      paint(now);
    };

    // Runs only while on screen; with reduced motion, one frame a minute keeps the light right.
    let minute = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      window.clearInterval(minute);
      if (!seen) return;
      if (still.matches) {
        paint(performance.now());
        minute = window.setInterval(() => paint(performance.now()), 60_000);
      } else raf = requestAnimationFrame(loop);
    };

    fit();
    // Fitting changes the box's own height, so it waits for the next frame.
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(fitting);
      fitting = requestAnimationFrame(fit);
    });
    resize.observe(box);
    const view = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      update();
    });
    view.observe(box);
    still.addEventListener("change", update);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(fitting);
      window.clearInterval(minute);
      resize.disconnect();
      view.disconnect();
      still.removeEventListener("change", update);
    };
  }, []);

  return (
    // A close height is reserved up front, so the page barely moves when the canvas is sized.
    <div
      ref={boxRef}
      className={cn("flex h-[min(450px,62.5vw)] w-full items-end justify-center overflow-hidden", className)}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Pixel animation of Hans working at a desk with two monitors and a water-cooled PC, a cat beside the lamp and rain over the hills outside."
        className="block shrink-0 [image-rendering:pixelated]"
      />
    </div>
  );
}
