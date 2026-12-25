"use client";

import React from "react";

/**
 * Lets a list-and-detail section answer links such as `/#whispr-hallucinations`
 * by opening that project. The section says which ids are its own.
 */
export const useOpenEntry = (
  sectionId: string,
  owns: (id: string) => boolean,
  select: (id: string) => void,
) => {
  const latest = React.useRef({ owns, select });
  React.useEffect(() => {
    latest.current = { owns, select };
  });

  React.useEffect(() => {
    const onHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!latest.current.owns(id)) return;
      latest.current.select(id);
      // Stacked layouts scroll to the write-up themselves once it opens.
      if (window.matchMedia("(max-width: 1023px)").matches) return;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(sectionId)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [sectionId]);
};
