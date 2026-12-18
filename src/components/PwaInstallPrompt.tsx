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
  const [isAndroid, setIsAndroid] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [visible, setVisible] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    if (standalone) return;

    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || "0");
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000) {
      return;
    }

    const ua = window.navigator.userAgent;
    const iosDevice = /iphone|ipad|ipod/i.test(ua) && !("MSStream" in window);
    const androidDevice = /android/i.test(ua);
    setIsIOS(iosDevice);
    setIsAndroid(androidDevice);

    const cachedPrompt = (window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }).__rramadhanInstallPrompt;
    if (cachedPrompt) {
      setDeferredPrompt(cachedPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      (window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }).__rramadhanInstallPrompt = ev;
      setDeferredPrompt(ev);
    };

    const onOpenInstall = () => {
      localStorage.removeItem(DISMISS_KEY);
      const cached = (window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }).__rramadhanInstallPrompt;
      if (cached) {
        setDeferredPrompt(cached);
      }
      setManualOpen(true);
      setVisible(true);
    };

    const onAppInstalled = () => {
      (window as unknown as { __rramadhanInstallPrompt?: BeforeInstallPromptEvent }).__rramadhanInstallPrompt = undefined;
      setDeferredPrompt(null);
      setVisible(false);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("rramadhan:open-install", onOpenInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    // Show after user has explored the app briefly (4 seconds)
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 4000);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("rramadhan:open-install", onOpenInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (
    isStandalone ||
    !visible ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/nearby/admin")
  ) {
    return null;
  }

  // Auto-show when native prompt is ready, on iOS, on Android mobile, or when manually opened
  if (!deferredPrompt && !isIOS && !isAndroid && !manualOpen) {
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
            <p className="text-xs font-bold text-white">
              {lang === "bn" ? "ফোনে R-Ramadhan অ্যাপ ইনস্টল করুন" : "Install R-Ramadhan App"}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
              {lang === "bn"
                ? "হোম স্ক্রিন থেকে ফুল-স্ক্রিনে দ্রুত খুলুন — অফলাইন ক্যালেন্ডার ও নোটিফিকেশনসহ।"
                : "Launch full-screen from your Home Screen with offline calendar & alerts."}
            </p>
          </div>
        </div>

        {deferredPrompt ? (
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
        ) : isIOS ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 text-[11px] text-slate-200">
            <p className="flex items-center gap-1.5 font-semibold text-brand-gold">
              <FiSmartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === "bn" ? "iPhone-এ সেট করার নিয়ম:" : "How to install on iPhone:"}</span>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-1 text-slate-300">
              <span>{lang === "bn" ? "নিচের" : "Tap"}</span>
              <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                <FiShare className="h-3 w-3 text-brand-teal" />
                {lang === "bn" ? "Share" : "Share"}
              </span>
              <span>
                {lang === "bn"
                  ? "বাটনে ট্যাপ করে 'Add to Home Screen' সিলেক্ট করুন।"
                  : "then choose 'Add to Home Screen'."}
              </span>
            </p>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 text-[11px] text-slate-200">
            <p className="flex items-center gap-1.5 font-semibold text-brand-gold">
              <FiSmartphone className="h-3.5 w-3.5 shrink-0" />
              <span>
                {lang === "bn" ? "ব্রাউজার থেকে ইনস্টল করার নিয়ম:" : "How to install from browser:"}
              </span>
            </p>
            <p className="mt-1 text-slate-300">
              {lang === "bn"
                ? "ব্রাউজারের উপরের ৩-ডট (⋮) মেনুতে ট্যাপ করে 'Install app' বা 'Add to Home screen' সিলেক্ট করুন।"
                : "Tap the browser menu (⋮) and choose 'Install app' or 'Add to Home screen'."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
