"use client";

import React from "react";
import { HandwritingText } from "@/components/ui/handwriting-text";
import { useFooterUncovered } from "@/lib/footer-uncovered";

/**
 * The footer's handwritten heading, drawn only once the plate is actually
 * uncovered, so the pen never runs behind a closed door.
 */
export const FooterHeading: React.FC = () => {
  const revealed = useFooterUncovered();

  return (
    <h2 className="font-serif leading-[1.05] font-semibold tracking-tight">
      <HandwritingText
        text="That's it. For Now"
        height="clamp(2.75rem, 7vw, 4rem)"
        duration={2.1}
        strokeWidth={1.4}
        start={revealed}
        trimSides
        className="block text-neutral-900"
      />
    </h2>
  );
};
