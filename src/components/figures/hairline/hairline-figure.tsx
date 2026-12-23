"use client";

import React from "react";
import HL from "./kernel";
import project from "./project";
import rooms from "./rooms";
import scan from "./scan";
import traces from "./traces";
import word from "./word";

/** What every figure in this folder exports. */
type Figure = {
  name: string;
  means: string;
  range: number[];
  mount: (
    host: { stage: HTMLElement; svg: SVGSVGElement; read: { textContent: string } },
    value: number,
  ) => { destroy: () => void };
};

/**
 * Hosts one Hairline figure: a small isometric line drawing that answers the
 * pointer. The figure draws itself into the svg; this gives it a stage, a
 * read-out in the corner, and the line underneath that says what it shows.
 */
const HairlineFigure: React.FC<{ figure: Figure }> = ({ figure }) => {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const readRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const stage = stageRef.current;
    const svg = svgRef.current;
    const read = readRef.current;
    if (!stage || !svg || !read) return undefined;
    HL.inject(document);
    read.textContent = "rest";
    const handle = figure.mount({ stage, svg, read: read as { textContent: string } }, figure.range[1]);
    return handle.destroy;
  }, [figure]);

  return (
    <figure className="max-w-[34rem]">
      <div className="relative">
        <span
          ref={readRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 z-10 font-mono text-xs text-muted-foreground"
        />
        <div
          ref={stageRef}
          data-hairline={figure.name}
          role="img"
          aria-label={figure.means}
          // Solids are filled with the ground colour, so it has to be the page's.
          style={{ "--hairline-plate": "var(--background)" } as React.CSSProperties}
        >
          <svg ref={svgRef} viewBox="0 0 400 320" aria-hidden="true" />
        </div>
      </div>
      <figcaption className="font-mono text-xs leading-relaxed text-muted-foreground">{figure.means}</figcaption>
    </figure>
  );
};

const host = (figure: Figure): React.FC =>
  function Hosted() {
    return <HairlineFigure figure={figure} />;
  };

export const ScanFigure = host(scan);
export const RoomsFigure = host(rooms);
export const WordFigure = host(word);
export const TracesFigure = host(traces);
export const ProjectFigure = host(project);
