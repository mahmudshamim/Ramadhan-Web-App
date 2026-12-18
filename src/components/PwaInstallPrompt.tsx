"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FiDownload, FiShare, FiSmartphone, FiX } from "react-icons/fi";
import { useLang } from "../lib/i18n";
import { trackEvent } from "../lib/analytics";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "rramadhan_pwa_install_dismissed_at";
const DISMISS_DAYS = 7;

export default function PwaInstallPrompt() {
  const { lang } = useLang();
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isIOSChrome, setIsIOSChrome] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isMacSafari, setIsMacSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [visible, setVisible] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice = /iphone|ipad|ipod/i.test(ua) && !("MSStream" in window);
    const iosChrome = iosDevice && /crios/i.test(ua);
    const androidDevice = /android/i.test(ua);
    const macSafari =
      /macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|crios|edg|firefox/i.test(ua);

    setIsIOS(iosDevice);
    setIsIOSChrome(iosChrome);
    setIsAndroid(androidDevice);
    setIsMacSafari(macSafari);

    const cachedPrompt = (
      window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }
    ).__rramadhanInstallPrompt;
    if (cachedPrompt) {
      setDeferredPrompt(cachedPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      (
        window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }
      ).__rramadhanInstallPrompt = ev;
      setDeferredPrompt(ev);
    };

    const onOpenInstall = () => {
      localStorage.removeItem(DISMISS_KEY);
      const cached = (
        window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }
      ).__rramadhanInstallPrompt;
      if (cached) {
        setDeferredPrompt(cached);
      }
      setManualOpen(true);
      setVisible(true);
    };

    const onAppInstalled = () => {
      (
        window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }
      ).__rramadhanInstallPrompt = undefined;
      setDeferredPrompt(null);
      setManualOpen(false);
      setVisible(false);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("rramadhan:open-install", onOpenInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if (standalone) {
      return () => {
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
        window.removeEventListener("rramadhan:open-install", onOpenInstall);
        window.removeEventListener("appinstalled", onAppInstalled);
      };
    }

    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || "0");
    let timer: number | undefined;
    if (!dismissedAt || Date.now() - dismissedAt >= DISMISS_DAYS * 24 * 60 * 60 * 1000) {
      timer = window.setTimeout(() => {
        setVisible(true);
      }, 4000);
    }

    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("rramadhan:open-install", onOpenInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (!visible) return null;
  if (
    !manualOpen &&
    (isStandalone || pathname?.startsWith("/admin") || pathname?.startsWith("/nearby/admin"))
  ) {
    return null;
  }

  // Auto-banner only shows when native prompt is ready, or on iOS/Android
  if (!manualOpen && !deferredPrompt && !isIOS && !isAndroid) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    trackEvent("pwa_install_dismissed");
    setManualOpen(false);
    setVisible(false);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    trackEvent("pwa_install_choice", { outcome: choice.outcome });
    if (choice.outcome === "accepted") {
      setManualOpen(false);
      setVisible(false);
    }
    setDeferredPrompt(null);
  };

  const renderInstructions = () => {
    if (deferredPrompt) {
      return (
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="rounded-xl px-3 py-2 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            {lang === "bn" ? "পরে" : "Later"}
          </button>
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95"
          >
            <FiDownload className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "অ্যাপ ইনস্টল করুন" : "Install App"}</span>
          </button>
        </div>
      );
    }

    if (isIOS) {
      return (
        <div className="mt-3.5 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-xs text-slate-200 sm:text-sm">
          <p className="flex items-center gap-2 text-xs font-bold text-brand-gold sm:text-sm">
            <FiSmartphone className="h-4 w-4 shrink-0" />
            <span>
              {isIOSChrome
                ? lang === "bn"
                  ? "iPhone Chrome-এ ইনস্টল করার নিয়ম:"
                  : "Install on iPhone Chrome:"
                : lang === "bn"
                  ? "iPhone Safari-তে ইনস্টল করার নিয়ম:"
                  : "Install on iPhone Safari:"}
            </span>
          </p>
          <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
            {isIOSChrome ? (
              lang === "bn" ? (
                <>
                  <p>
                    ১. <strong className="text-white">Chrome-এর উপরের ডানদিকের (↑) Share আইকনে</strong> ট্যাপ করুন।
                  </p>
                  <p>
                    ২. মেনু খুললে <strong className="text-white">নিচে স্ক্রল করে &apos;Add to Home Screen&apos;</strong> বা <strong className="text-white">&apos;হোম স্ক্রিনে যোগ করুন&apos;</strong> সিলেক্ট করুন।
                  </p>
                  <p className="text-amber-200/90">
                    টিপস: Chrome-এ অপশন না পেলে লিংকটি <strong>Safari</strong>-তে খুলে নিচের Share (↑) → নিচে স্ক্রল → Add to Home Screen দিন।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. Tap the <strong className="text-white">Share icon (↑)</strong> at the{" "}
                    <strong className="text-white">top right</strong> of Chrome.
                  </p>
                  <p>
                    2. <strong className="text-white">Scroll down</strong> in that menu and tap{" "}
                    <strong className="text-white">&apos;Add to Home Screen&apos;</strong>.
                  </p>
                  <p className="text-amber-200/90">
                    Tip: If you don&apos;t see it in Chrome, open this page in <strong>Safari</strong> → bottom Share (↑) → scroll down → Add to Home Screen.
                  </p>
                </>
              )
            ) : lang === "bn" ? (
              <>
                <p>
                  ১. <strong className="text-white">Safari-র নিচের বারে</strong> থাকা{" "}
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-teal">
                    <FiShare className="h-3.5 w-3.5" /> Share
                  </span>{" "}
                  আইকনে ট্যাপ করুন।
                </p>
                <p>
                  ২. মেনুতে <strong className="text-white">নিচে স্ক্রল করে &apos;Add to Home Screen&apos;</strong> (বা &apos;হোম স্ক্রিনে যোগ করুন&apos;) সিলেক্ট করুন।
                </p>
              </>
            ) : (
              <>
                <p>
                  1. Tap the{" "}
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-teal">
                    <FiShare className="h-3.5 w-3.5" /> Share
                  </span>{" "}
                  icon in <strong className="text-white">Safari&apos;s bottom bar</strong>.
                </p>
                <p>
                  2. <strong className="text-white">Scroll down</strong> and tap{" "}
                  <strong className="text-white">&apos;Add to Home Screen&apos;</strong>.
                </p>
              </>
            )}
          </div>
        </div>
      );
    }

    if (isMacSafari) {
      return (
        <div className="mt-3.5 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-xs text-slate-200 sm:text-sm">
          <p className="flex items-center gap-2 text-xs font-bold text-brand-gold sm:text-sm">
            <FiSmartphone className="h-4 w-4 shrink-0" />
            <span>{lang === "bn" ? "Mac Safari-তে ইনস্টল করার নিয়ম:" : "Install on Mac Safari:"}</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
            {lang === "bn"
              ? "Safari-র উপরের মেনু থেকে File → 'Add to Dock...' (অথবা Share ↑ → Add to Dock) ক্লিক করুন।"
              : "In Safari's top menu bar, click File → 'Add to Dock...' (or Share ↑ → Add to Dock)."}
          </p>
        </div>
      );
    }

    return (
      <div className="mt-3.5 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 text-xs text-slate-200 sm:text-sm">
        <p className="flex items-center gap-2 text-xs font-bold text-brand-gold sm:text-sm">
          <FiSmartphone className="h-4 w-4 shrink-0" />
          <span>{lang === "bn" ? "ব্রাউজার থেকে ইনস্টল করার নিয়ম:" : "How to install from browser:"}</span>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
          {lang === "bn"
            ? "ব্রাউজারের উপরের ৩-ডট (⋮) মেনুতে ট্যাপ করে 'Install app' বা 'Add to Home screen' সিলেক্ট করুন।"
            : "Tap your browser menu (⋮) and choose 'Install app' or 'Add to Home screen'."}
        </p>
      </div>
    );
  };

  // When manually triggered from Settings/Widget without native prompt, show a clear centered modal
  if (manualOpen && !deferredPrompt) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        onClick={dismiss}
        className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-sm rounded-3xl border border-brand-gold/40 bg-[#071B1B] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
        >
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close install prompt"
            className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:text-white"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-start gap-3 pr-6">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-brand-gold/40 bg-brand-emerald/30">
              <Image
                src="/assets/ramadhan-logo-v2.png"
                alt="R-Ramadhan"
                fill
                sizes="44px"
                className="object-cover"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-white sm:text-base">
                {lang === "bn" ? "ফোনে R-Ramadhan অ্যাপ ইনস্টল করুন" : "Install R-Ramadhan App"}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                {lang === "bn"
                  ? "হোম স্ক্রিন থেকে ফুল-স্ক্রিনে খুলুন"
                  : "Launch full-screen from your Home Screen"}
              </p>
            </div>
          </div>

          {renderInstructions()}

          <button
            type="button"
            onClick={dismiss}
            className="mt-4 w-full rounded-2xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            {lang === "bn" ? "বুঝেছি" : "Got it"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Install app"
      className="fixed right-3 bottom-24 left-3 z-[85] mx-auto max-w-md lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0 lg:w-96"
    >
      <div className="relative overflow-hidden rounded-3xl border border-brand-gold/40 bg-[#071B1B]/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close install prompt"
          className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <FiX className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-brand-gold/40 bg-brand-emerald/30">
            <Image
              src="/assets/ramadhan-logo-v2.png"
              alt="R-Ramadhan"
              fill
              sizes="44px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white">
              {lang === "bn" ? "ফোনে R-Ramadhan অ্যাপ ইনস্টল করুন" : "Install R-Ramadhan App"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
              {lang === "bn"
                ? "হোম স্ক্রিন থেকে ফুল-স্ক্রিনে দ্রুত খুলুন — অফলাইন ক্যালেন্ডার ও নোটিফিকেশনসহ।"
                : "Launch full-screen from your Home Screen with offline calendar & alerts."}
            </p>
          </div>
        </div>

        {renderInstructions()}
      </div>
    </div>
  );
}
