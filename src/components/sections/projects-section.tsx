"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ProjectRow,
  ProjectDetail,
  type ProjectEntry,
} from "@/components/sections/project-entry";
import {
  WEBSITES,
  WebsiteShowcaseDetail,
} from "@/components/sections/website-showcase";
import { useReportSelection } from "@/components/ui/selection-context";

// Loaded only when a project is opened. The options are spelled out each time
// because next/dynamic needs them as literals.
const ScanFigure = dynamic(() => import("@/components/figures/hairline/hairline-figure").then((m) => m.ScanFigure), {
  ssr: false,
  loading: () => <div className="aspect-[5/4] w-full max-w-[34rem]" />,
});
const RoomsFigure = dynamic(() => import("@/components/figures/hairline/hairline-figure").then((m) => m.RoomsFigure), {
  ssr: false,
  loading: () => <div className="aspect-[5/4] w-full max-w-[34rem]" />,
});
const WordFigure = dynamic(() => import("@/components/figures/hairline/hairline-figure").then((m) => m.WordFigure), {
  ssr: false,
  loading: () => <div className="aspect-[5/4] w-full max-w-[34rem]" />,
});
const TracesFigure = dynamic(() => import("@/components/figures/hairline/hairline-figure").then((m) => m.TracesFigure), {
  ssr: false,
  loading: () => <div className="aspect-[5/4] w-full max-w-[34rem]" />,
});

const COURSE_PROJECTS: ProjectEntry[] = [
  {
    id: "aura-screen",
    figure: ScanFigure,
    title: "Aura Screen",
    tagline: "Contactless health screening app, with Himanshu",
    period: "2026",
    problem:
      "A patient-facing way to get a quick health check without touching a device or reading a chart. Built with Himanshu.",
    approach:
      "A kiosk camera estimates pulse from the face, and a thermal camera reads skin temperature. Patients start a scan by scanning a QR code on their phone.\n\nThey get plain-language results with step-by-step explanations, a timeline of past sessions, and a way to share reports with their doctor through a separate portal.\n\nIt's built with React and Vite on the front end, Express and MongoDB on the back end, and Python for the signal analysis, and it was shaped by user testing.",
    links: [{ label: "Code", href: "https://github.com/hima1323/health-screening" }],
  },
  {
    id: "vln",
    figure: RoomsFigure,
    title: "Vision-Language Navigation",
    tagline: "CLIP-based navigation agent in the Habitat Simulator",
    period: "2026",
    problem:
      "From egocentric images and a language instruction, predict the next action (forward, turn left, turn right or stop) on Matterport3D scenes.",
    approach:
      "Pretrained CLIP ViT-B/16 encoders embed the images and the instruction. A cross-attention layer lets the text query the vision features, and a pooling step and a small MLP turn the result into an action.\n\nThe baseline reaches 70.32% validation accuracy. A lightweight fusion variant reaches 67.64% with 71.7% fewer trainable parameters, and a unified policy covers both ObjectNav and PointNav, scoring 79.49% on PointNav without language.\n\nTwo stress tests were telling: paraphrasing the instructions drops accuracy to 61.24%, and freezing the text encoder drops it to 17.52%.",
    links: [
      { label: "Code", href: "https://github.com/h4444n55555/AI211-Habitat-Lab-Project" },
    ],
  },
  {
    id: "riscv-assembler",
    figure: WordFigure,
    title: "64-bit RISC-V Assembler",
    tagline: "Two-pass RV64I assembler in C, with Ravikant Sharma",
    period: "2026",
    problem:
      "Translate RV64I base integer assembly into machine code. Built with Ravikant Sharma.",
    approach:
      "A two-pass assembler written in C. The first pass builds the symbol table and resolves labels, and the second encodes each instruction into binary.\n\nIts output mirrors the Venus simulator, which made it easy to check against a known reference.",
  },
  {
    id: "mmac-dashboards",
    figure: TracesFigure,
    title: "MMAC Study Hub",
    tagline: "Preview and request data from a multimodal affective computing study",
    period: "2026",
    problem:
      "Researchers outside IIT Ropar's Multimodal Affective Computing study need to see what its data looks like, and how clean it is, before asking to use it. The study also needs to control who receives it.",
    approach:
      "I built a Next.js and React site with one page each for thermal, ECG, EMG and rPPG, with plain-language explanations, plus a request form and a data use agreement. Until the study's recordings are released, it shows samples from open datasets.\n\nI also built Python and Streamlit capture dashboards for an ECG strap, a thermal camera and a pulse oximeter.\n\nWorked with Himanshu Patel.",
    links: [
      { label: "Live site", href: "https://multimodal-analysis-dashboards.vercel.app/" },
      { label: "Demo video", href: "https://www.youtube.com/watch?v=e6dh0Q-tbj0" },
      { label: "Code", href: "https://github.com/h4444n55555/Multimodal-Analysis-Dashboards" },
    ],
  },
];

const WEBSITE_IDS = new Set(WEBSITES.map((site) => site.id));

export const ProjectsSection: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [websitesOpen, setWebsitesOpen] = useState(true);

  const selectedWebsite = WEBSITES.find((w) => w.id === selectedId) ?? null;
  const selectedProject =
    !selectedWebsite && selectedId
      ? (COURSE_PROJECTS.find((p) => p.id === selectedId) ?? null)
      : null;

  // Lets the shared backdrop know whether this section is open.
  useReportSelection("projects", selectedId !== null);

  const toggleSelect = (id: string) =>
    setSelectedId((current) => (current === id ? null : id));

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
      {/* Left: grouped project list */}
      <nav
        aria-label="Other projects"
        className="lg:border-r lg:border-border lg:pr-10"
      >
        <ul className="flex flex-col">
          {/* Websites — collapsible group, header only toggles visibility */}
          <li>
            <button
              type="button"
              onClick={() => setWebsitesOpen((open) => !open)}
              aria-expanded={websitesOpen}
              className="flex w-full items-center gap-2 border-t border-dashed border-border px-2 py-3 text-left transition-colors hover:bg-tint-hover"
            >
              <ChevronRightIcon
                className={cn(
                  "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                  websitesOpen && "rotate-90",
                )}
              />
              <span className="font-mono text-xs font-semibold tracking-wide uppercase">
                Websites I Made
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                ({WEBSITES.length})
              </span>
            </button>

            <div
              className="grid transition-[grid-template-rows] duration-200 ease-in-out"
              style={{ gridTemplateRows: websitesOpen ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <ul className="flex flex-col">
                  {WEBSITES.map((site) => (
                    <li key={site.id}>
                      <button
                        type="button"
                        onClick={() => toggleSelect(site.id)}
                        aria-current={site.id === selectedId}
                        style={{ paddingLeft: "2.25rem" }}
                        className={cn(
                          "flex w-full items-baseline gap-4 border-t border-dashed border-border px-2 py-3 text-left transition-colors",
                          site.id === selectedId
                            ? "bg-tint-active/60"
                            : "hover:bg-tint-hover",
                        )}
                      >
                        <span className="min-w-0 truncate font-mono text-xs font-semibold tracking-wide uppercase">
                          {site.title}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                          {site.description}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {site.period}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>

          {/* Projects — flat, no grouping */}
          {COURSE_PROJECTS.map((project) => (
            <li key={project.id}>
              <ProjectRow
                entry={project}
                isActive={project.id === selectedId}
                onToggle={() => toggleSelect(project.id)}
              />
            </li>
          ))}
        </ul>
      </nav>

      {/* Right: video showcase for a selected website, essay detail for a
          selected startup/course project, or an idle state. */}
      {selectedId && WEBSITE_IDS.has(selectedId) ? (
        <WebsiteShowcaseDetail entry={selectedWebsite} />
      ) : (
        <ProjectDetail
          entry={selectedProject}
          idleLabel="select a project to inspect"
        />
      )}
    </div>
  );
};
