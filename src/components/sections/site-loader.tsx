"use client";

import React from "react";
import { LoadingScene } from "@/components/sections/loading-scene";

const SEEN_KEY = "intro-seen";
// Also kept in memory, for browsers that block session storage.
let seen = false;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const shouldSkip = () => {
  if (seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

const markSeen = () => {
  seen = true;
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // The in-memory flag still covers this page load.
  }
  listeners.forEach((listener) => listener());
};

/**
 * The intro plays once per visit, so coming back from the research notes or
 * reloading goes straight to the page. Skipped entirely for reduced motion.
 */
export const SiteLoader: React.FC = () => {
  const skip = React.useSyncExternalStore(subscribe, shouldSkip, () => false);

  if (skip) return null;
  return <LoadingScene onDone={markSeen} />;
};
