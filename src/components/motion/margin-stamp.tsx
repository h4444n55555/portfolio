"use client";

import React from "react";

const SECTIONS = [
  { id: "research", label: "I. Research" },
  { id: "projects", label: "II. Other Projects" },
  { id: "about", label: "III. About" },
];

/**
 * The line of type that runs up the left margin of a preprint, telling you
 * where you are. The rule beside it fills as the current section goes by.
 * Only on screens wide enough to have a margin.
 */
export const MarginStamp: React.FC = () => {
  const [current, setCurrent] = React.useState(-1);
  const fillRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = window.innerHeight * 0.5;
      let at = -1;
      let through = 0;
      SECTIONS.forEach(({ id }, i) => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (!box || box.top > line || box.bottom < line) return;
        at = i;
        through = (line - box.top) / box.height;
      });
      setCurrent(at);
      if (fillRef.current) fillRef.current.style.transform = `scaleY(${through})`;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-on={current >= 0}
      className="margin-stamp pointer-events-none fixed top-1/2 left-6 z-20 hidden h-56 -translate-y-1/2 items-center gap-3 xl:flex"
    >
      <span className="relative h-full w-px bg-border">
        <span ref={fillRef} style={{ transform: "scaleY(0)" }} className="absolute inset-0 origin-top bg-foreground" />
      </span>
      <span className="grid rotate-180 font-serif text-sm text-muted-foreground [writing-mode:vertical-rl]">
        {SECTIONS.map((s, i) => (
          <span key={s.id} data-on={i === current} className="margin-stamp-label col-start-1 row-start-1 text-center">
            {s.label}
          </span>
        ))}
      </span>
    </div>
  );
};
