"use client";

import React from "react";

/**
 * True once the footer has actually been uncovered, and from then on.
 *
 * The footer sits behind the page and intersects the viewport from the very
 * first frame, so an IntersectionObserver fires while it is still hidden.
 * Scroll progress is the honest signal: the plate is only clear of the
 * sections above it near the very end of the scroll.
 */
export const useFooterUncovered = () => {
  const [uncovered, setUncovered] = React.useState(false);

  React.useEffect(() => {
    if (uncovered) return undefined;

    const check = () => {
      const el = document.scrollingElement ?? document.documentElement;
      const remaining = el.scrollHeight - (el.scrollTop + window.innerHeight);
      if (remaining <= window.innerHeight * 0.15) setUncovered(true);
    };

    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [uncovered]);

  return uncovered;
};
