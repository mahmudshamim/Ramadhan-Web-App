"use client";

import { track } from "@vercel/analytics/react";

type EventProps = Record<string, string | number | boolean>;

export function trackEvent(name: string, props?: EventProps): void {
  if (typeof window === "undefined") return;
  try {
    track(name, props);
  } catch {
    // Ignore analytics errors if blocked by adblockers
  }

  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === "function") {
      gtag("event", name, props ?? {});
    }
  } catch {
    // Ignore gtag errors
  }
}
