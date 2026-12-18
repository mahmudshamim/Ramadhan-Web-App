"use client";

import { useEffect, useState } from "react";
import { FiRefreshCw, FiX } from "react-icons/fi";
import { useLang } from "../lib/i18n";

export default function ServiceWorker() {
  const { lang } = useLang();
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [showUpdate, setShowUpdate] = useState(false);

  useEffect(() => {
    const navWithBadge = navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
    };
    if (typeof navWithBadge.setAppBadge === "function") {
      // Show remaining days until Eid-ul-Fitr (or Ramadan days left) on installed PWA icon
      const ramadanEndMs = new Date("2027-03-10T23:59:59+06:00").getTime();
      const ramadanStartMs = new Date("2027-02-09T00:00:00+06:00").getTime();
      const nowMs = Date.now();
      let badgeCount = 0;
      if (nowMs >= ramadanStartMs && nowMs <= ramadanEndMs) {
        badgeCount = Math.max(1, Math.ceil((ramadanEndMs - nowMs) / 86400000));
      } else if (nowMs < ramadanStartMs) {
        badgeCount = Math.max(1, Math.ceil((ramadanStartMs - nowMs) / 86400000));
      }
      if (badgeCount > 0) {
        void navWithBadge.setAppBadge(badgeCount).catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let refreshing = false;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (registration.waiting) {
          setWaitingWorker(registration.waiting);
          setShowUpdate(true);
        }

        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
              setShowUpdate(true);
            }
          });
        });

        const checkForUpdate = () => {
          if (document.visibilityState === "visible") {
            registration.update().catch(() => {});
          }
        };

        document.addEventListener("visibilitychange", checkForUpdate);
        return () => {
          document.removeEventListener("visibilitychange", checkForUpdate);
        };
      })
      .catch(() => {
        // silent failure
      });

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    setShowUpdate(false);
  };

  if (!showUpdate) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-[90] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-brand-gold/40 bg-brand-deep/95 px-4 py-3 shadow-2xl backdrop-blur-xl lg:bottom-6 lg:left-auto lg:right-6">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">
          {lang === "bn" ? "নতুন আপডেট পাওয়া গেছে" : "New update available"}
        </p>
        <p className="text-[11px] text-slate-300">
          {lang === "bn" ? "সর্বশেষ ভার্সন পেতে রিফ্রেশ করুন।" : "Refresh to get the latest version."}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={applyUpdate}
          className="btn-gold flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider"
        >
          <FiRefreshCw className="h-3 w-3" />
          <span>{lang === "bn" ? "আপডেট" : "Update"}</span>
        </button>
        <button
          type="button"
          aria-label="Dismiss update"
          onClick={() => setShowUpdate(false)}
          className="rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
