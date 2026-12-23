"use client";

import React from "react";

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type DetailPaneProps = {
  /** Id of what is shown, or null when nothing is picked. */
  selectedId: string | null;
  /** The list this pane belongs to; "Back to list" returns here. */
  listRef: React.RefObject<HTMLElement | null>;
  /** Width from which the list and the pane sit side by side. */
  sideBySide: "md" | "lg";
  children: React.ReactNode;
};

const STACKED = { md: "(max-width: 767px)", lg: "(max-width: 1023px)" };

/**
 * The right-hand column of a list-and-detail section.
 *
 * Side by side, picking a row visibly changes the pane next to it. On a phone
 * the pane is stacked under the list, usually off screen, so a tap would seem
 * to do nothing. There, the pane scrolls into view when the selection changes
 * and offers a way back to the list.
 */
export const DetailPane: React.FC<DetailPaneProps> = ({
  selectedId,
  listRef,
  sideBySide,
  children,
}) => {
  const paneRef = React.useRef<HTMLDivElement>(null);
  // Starts at the initial selection so nothing scrolls on page load.
  const shown = React.useRef(selectedId);

  React.useEffect(() => {
    if (shown.current === selectedId) return;
    shown.current = selectedId;
    if (!selectedId || !window.matchMedia(STACKED[sideBySide]).matches) return;
    paneRef.current?.focus({ preventScroll: true });
    paneRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }, [selectedId, sideBySide]);

  const backToList = () => {
    const list = listRef.current;
    list?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "center",
    });
    list
      ?.querySelector<HTMLElement>("[data-selected=true]")
      ?.focus({ preventScroll: true });
  };

  return (
    <div ref={paneRef} tabIndex={-1} className="min-w-0 scroll-mt-6 outline-none">
      {selectedId && (
        <button
          type="button"
          onClick={backToList}
          className={`mb-4 py-2 font-mono text-xs tracking-wide text-muted-foreground uppercase hover:text-foreground ${
            sideBySide === "md" ? "md:hidden" : "lg:hidden"
          }`}
        >
          ↑ Back to list
        </button>
      )}
      {children}
    </div>
  );
};
