"use client";

import React from "react";

type RevealProps = {
  children: React.ReactNode;
  className?: string;
  /** Place in a run; each step waits a little longer. */
  index?: number;
  as?: "div" | "li" | "header" | "section";
};

/**
 * Brings its content in the first time it scrolls into view.
 *
 * The page is served fully visible. Only once script is running, motion is
 * allowed and the element is still below the fold does it get hidden to be
 * revealed later, so nothing can get stuck out of sight. `data-reveal` is set
 * here by hand, and globals.css decides what the two states look like.
 */
export const Reveal: React.FC<RevealProps> = ({ children, className, index = 0, as: Tag = "div" }) => {
  const ref = React.useRef<HTMLElement>(null);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return undefined;
    el.dataset.reveal = "waiting";
    const sight = new IntersectionObserver(
      ([entry]) => {
        // Also when it is already above: a jump link can fly straight past.
        if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
        el.dataset.reveal = "shown";
        sight.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    sight.observe(el);
    return () => {
      sight.disconnect();
      delete el.dataset.reveal;
    };
  }, []);

  return (
    <Tag ref={ref as React.Ref<never>} className={className} style={{ "--i": index } as React.CSSProperties}>
      {children}
    </Tag>
  );
};
