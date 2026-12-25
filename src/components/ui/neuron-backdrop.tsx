"use client";

import React from "react";
import { DOTS, GRID, PATH, SOMA_AT } from "@/components/figures/neuron/neuron-data";
import { useSelectionState } from "@/components/ui/selection-context";

type Band = { top: number; height: number };

/** Path covered per second, in dots, and the pause between signals. */
const SPEED = 105;
const REST = 1.6;
/** How long the lit tail behind a signal is, in dots. */
const TAIL = 26;
/** The site's pink, deep enough to read as a dot on white. */
const LIT = "oklch(0.68 0.19 8)";

/**
 * The dithered neuron behind Research and Projects, drawn dot by dot so that it
 * can fire: a signal runs in along the dendrites, gathers in the cell body and
 * travels out down the axon, then rests and goes again.
 *
 * Opening a project dissolves the half of the figure behind that section, and
 * closing it brings the dots back. The figure is laid out against the closed
 * sections' height and held there, because an open pane makes its section
 * taller and scaling to that would slide the drawing down the page.
 */
export const NeuronBackdrop: React.FC<{
  /** Ids of the two sections the artwork spans, in document order. */
  sectionIds: [string, string];
}> = ({ sectionIds }) => {
  const selection = useSelectionState();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const openRef = React.useRef<[boolean, boolean]>([false, false]);
  const wakeRef = React.useRef<() => void>(() => {});
  const [first, second] = sectionIds;

  const research = selection?.research ?? false;
  const projects = selection?.projects ?? false;
  React.useEffect(() => {
    openRef.current = [research, projects];
    wakeRef.current();
  }, [research, projects]);

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const parent = root?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !parent || !ctx) return undefined;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const raw = Uint8Array.from(atob(DOTS), (c) => c.charCodeAt(0));
    const count = raw.length / 4;

    let frozen: { width: number; height: number } | null = null;
    let split = 0; // where Research ends, in css px from the top
    let size = 0;
    let left = 0;
    let top = 0;
    let frame = 0;
    let last = 0;
    let signal = -TAIL;
    let onScreen = false;
    const shown = [1, 1];

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!size) return;
      const ratio = canvas.width / canvas.clientWidth;
      const cell = (size / GRID) * ratio;
      const lit: number[] = [];
      ctx.fillStyle = "#000";
      for (let i = 0; i < count; i++) {
        const gx = raw[i * 4];
        const gy = raw[i * 4 + 1];
        const x = left * ratio + gx * cell;
        const y = top * ratio + gy * cell;
        // Each dot has its own place in the order the figure dissolves in.
        const order = ((gx * 7 + gy * 13 + ((gx * gy) % 11) * 5) % 64) / 64;
        if (shown[y / ratio < split ? 0 : 1] <= order) continue;
        const at = raw[i * 4 + 2] + raw[i * 4 + 3] * 256;
        const behind = signal - at;
        if (behind >= 0 && behind < TAIL) {
          lit.push(x, y, 1 - behind / TAIL);
          continue;
        }
        ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(cell), Math.ceil(cell));
      }
      for (let i = 0; i < lit.length; i += 3) {
        const heat = lit[i + 2];
        const grow = cell * 0.55 * heat;
        ctx.fillStyle = heat > 0.35 ? LIT : "#000";
        ctx.fillRect(lit[i] - grow / 2, lit[i + 1] - grow / 2, cell + grow, cell + grow);
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let moving = false;
      openRef.current.forEach((open, i) => {
        const want = open ? 0 : 1;
        if (shown[i] === want) return;
        moving = true;
        shown[i] = calm.matches ? want : Math.min(1, Math.max(0, shown[i] + (open ? -dt : dt) * 2.4));
      });
      if (!calm.matches) {
        // Slows through the cell body, where the signal adds up.
        const gathering = Math.abs(signal - SOMA_AT) < 14 ? 0.4 : 1;
        signal += SPEED * gathering * dt;
        if (signal > PATH + TAIL + SPEED * REST) signal = -4;
      }
      draw();
      if (onScreen && (moving || !calm.matches)) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame || !onScreen) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    const measure = () => {
      const a = document.getElementById(first)?.getBoundingClientRect();
      const b = document.getElementById(second)?.getBoundingClientRect();
      if (!a || !b || !root.clientWidth) return;
      const bands: [Band, Band] = [
        { top: 0, height: a.height },
        { top: a.height, height: b.height },
      ];
      split = bands[1].top;
      const closed = !openRef.current[0] && !openRef.current[1];
      const total = bands[0].height + bands[1].height;
      if (!frozen || frozen.width !== root.clientWidth) {
        if (closed || !frozen) frozen = { width: root.clientWidth, height: total };
      }
      const box = root.clientWidth;
      size = Math.min(box, frozen.height);
      // Runs off the right edge, the way a plate bleeds off a printed page.
      left = box - size + box * (window.innerWidth >= 1024 ? 0.12 : 0.18);
      top = (frozen.height - size) / 2;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const height = Math.min(total, top + size + 4);
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(box * ratio);
      canvas.height = Math.round(height * ratio);
      draw();
    };

    const sizes = new ResizeObserver(measure);
    [first, second].forEach((id) => {
      const el = document.getElementById(id);
      if (el) sizes.observe(el);
    });
    sizes.observe(root);
    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      wake();
    });
    sight.observe(canvas);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      wakeRef.current = () => {};
    };
  }, [first, second]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-[min(58vw,760px)] overflow-hidden select-none md:block lg:w-[min(52vw,880px)]"
    >
      <canvas ref={canvasRef} className="absolute top-0 left-0 w-full" />
    </div>
  );
};
