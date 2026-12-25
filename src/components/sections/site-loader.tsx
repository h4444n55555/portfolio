"use client";

import React from "react";
import { LoadingScene } from "@/components/sections/loading-scene";
import { markSeen, useIntroSkipped } from "@/lib/intro";

/**
 * The intro plays once per visit, so coming back from the research notes or
 * reloading goes straight to the page. Skipped entirely for reduced motion.
 */
export const SiteLoader: React.FC = () => {
  const skip = useIntroSkipped();

  if (skip) return null;
  return <LoadingScene onDone={markSeen} />;
};
