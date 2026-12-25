"use client";

import React from "react";

const EVENT = "open-entry";

/** Opens a project by id, from anywhere on the page, and brings it into view. */
export const openEntry = (id: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));

/**
 * Lets a list-and-detail section answer `openEntry`, and links such as
 * `/#whispr-hallucinations`. The section says which ids are its own.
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
    const open = (id: string) => {
      if (!latest.current.owns(id)) return;
      latest.current.select(id);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Stacked layouts scroll to the write-up themselves once it opens.
      const stacked = window.matchMedia("(max-width: 1023px)").matches;
      if (!stacked) {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      }
    };
    const onEvent = (e: Event) => open((e as CustomEvent<string>).detail);
    const onHash = () => open(decodeURIComponent(window.location.hash.slice(1)));
    onHash();
    window.addEventListener(EVENT, onEvent);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener(EVENT, onEvent);
      window.removeEventListener("hashchange", onHash);
    };
  }, [sectionId]);
};
