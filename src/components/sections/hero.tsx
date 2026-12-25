"use client";

import React from "react";
import Link from "next/link";
import { ParallaxLayers } from "@/components/ui/parallax-scrolling";
import { Walkers } from "@/components/figures/walkers/walkers";
import { useHeroVisible } from "@/lib/intro";

const LINES = ["There's always something", "worth figuring out."];

const CONTENTS = [
  { index: "I.", label: "Research", href: "#research" },
  { index: "II.", label: "Projects", href: "#projects" },
  { index: "III.", label: "About", href: "#about" },
];

/**
 * Hero: a printed plate that has come to life. Halftone figures walk along a
 * ruled axis, with the caption set behind them and the wordmark in the nav
 * position.
 *
 * The work comes first here: every figure is captioned with a project and opens
 * it. About carries the biography, so the rest is a wordmark, a one-line
 * framing, and depth. The caption drifts up behind the figures on scroll.
 *
 * Light ground rather than dark: the artwork is black ink drawn for paper.
 */
export const Hero: React.FC = () => {
  const visible = useHeroVisible();

  return (
    <section
      data-on={visible}
      className="hero relative h-screen overflow-hidden bg-[#f7f7f5] text-foreground supports-[height:100svh]:h-svh"
    >
      <ParallaxLayers className="absolute inset-0">
        {/* Layer 1 — furthest back, moves most. The graph paper under the
            research-paper look, sliding slowly past the walkers. */}
        <div
          data-parallax-layer="1"
          className="pointer-events-none absolute inset-x-0 -top-[20%] h-[140%] overflow-hidden opacity-[0.45]"
        >
          <div
            className="hero-grid absolute inset-y-0 left-0 w-[calc(100%+56px)]"
            style={{
              backgroundImage:
                "linear-gradient(to right, oklch(0.145 0 0 / 0.07) 1px, transparent 1px), linear-gradient(to bottom, oklch(0.145 0 0 / 0.07) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />
        </div>

        {/* Layer 2 — the caption, set as a figure note. */}
        <div
          data-parallax-layer="2"
          className="pointer-events-none absolute inset-x-0 top-0 px-6 pt-28 md:px-10 md:pt-32 lg:px-16"
        >
          <div className="flex flex-col items-start gap-5 text-left">
            <p className="max-w-3xl font-serif text-3xl leading-[1.15] text-foreground/85 md:text-5xl lg:text-6xl">
              {LINES.map((line, i) => (
                <span key={line} className="hero-line" style={{ "--i": i } as React.CSSProperties}>
                  <span>{line} </span>
                </span>
              ))}
            </p>
            <p className="hero-note max-w-xl font-serif text-lg leading-relaxed text-foreground/65 italic md:text-2xl">
              I build, experiment, and research around AI and machine learning.
            </p>
          </div>
        </div>
      </ParallaxLayers>

      {/* Running head. Outside the parallax so it stays put like a nav bar. */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-baseline justify-between px-6 pt-8 pr-16 md:px-10 md:pr-20 lg:px-16 lg:pr-28">
        <h1 className="font-serif text-lg font-semibold tracking-tight text-foreground">
          Hans Nongmaithem
        </h1>
        <nav aria-label="Contents" className="hidden gap-7 font-mono text-xs tracking-wide md:flex">
          {CONTENTS.map((item) => (
            <a key={item.href} href={item.href} className="ink-link text-foreground/80 hover:text-foreground">
              <span className="text-foreground/55">{item.index}</span> {item.label}
            </a>
          ))}
          <Link href="/notes" className="ink-link text-foreground/80 hover:text-foreground">
            Notes
          </Link>
        </nav>
      </div>

      <Walkers />
    </section>
  );
};
