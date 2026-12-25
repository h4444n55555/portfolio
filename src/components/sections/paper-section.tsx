import React from "react";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

type PaperSectionProps = {
  id: string;
  index: string;
  title: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Shared journal-article chrome: numbered header over a bordered section.
 * Body layout (single column, two-column flow, custom grid) is left to
 * the caller since it differs per section.
 */
export const PaperSection: React.FC<PaperSectionProps> = ({
  id,
  index,
  title,
  className,
  children,
}) => {
  return (
    <section
      id={id}
      className={cn(
        "relative px-6 py-20 md:px-10 lg:px-16",
        className
      )}
    >
      {/* The rule above a section draws itself across the page. */}
      <Reveal className="section-rule absolute inset-x-0 top-0 h-px">
        <span className="block h-full bg-border" />
      </Reveal>
      <div className="mx-auto max-w-5xl">
        <Reveal as="header" className="section-head mb-10 flex items-baseline gap-4">
          <span className="font-mono text-sm text-muted-foreground">{index}</span>
          <h2 className="font-serif text-2xl font-semibold tracking-tight md:text-3xl">
            <span className="block">{title}</span>
          </h2>
        </Reveal>

        {children}
      </div>
    </section>
  );
};
