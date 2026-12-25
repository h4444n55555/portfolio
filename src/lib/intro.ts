"use client";

import React from "react";

const SEEN_KEY = "intro-seen";
// Also kept in memory, for browsers that block session storage.
let seen = false;
let lifting = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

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

/** The intro has started to fade, so what is behind it can begin. */
export const markLifting = () => {
  lifting = true;
  tell();
};

/** The intro has finished and won't play again this visit. */
export const markSeen = () => {
  seen = true;
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // The in-memory flag still covers this page load.
  }
  tell();
};

export const useIntroSkipped = () => React.useSyncExternalStore(subscribe, shouldSkip, () => false);

/** True once the hero is visible: the intro is lifting, or never played. */
export const useHeroVisible = () =>
  React.useSyncExternalStore(subscribe, () => lifting || shouldSkip(), () => false);
