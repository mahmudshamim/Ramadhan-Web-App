"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useLang } from "../lib/i18n";

const SPLASH_KEY = "rramadhan_splash_seen";

export default function SplashScreen() {
  const { t } = useLang();
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) {
        return;
      }
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // Ignore storage access errors in restricted modes.
    }

    setVisible(true);

    const fadeTimer = setTimeout(() => setFading(true), 1450);
    const hideTimer = setTimeout(() => setVisible(false), 1950);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  const dismiss = () => {
    setFading(true);
    setTimeout(() => setVisible(false), 350);
  };

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={dismiss}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-brand-deep px-6 transition-opacity duration-500 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Ambient radial glow & pattern */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 40%, rgba(227, 193, 122, 0.14), rgba(11, 43, 43, 0.65) 45%, rgba(7, 27, 27, 0.98) 80%)"
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: 'url("/assets/bg-pattern.png")',
          backgroundRepeat: "repeat",
          backgroundSize: "360px"
        }}
      />

      <div className="relative z-10 flex max-w-md flex-col items-center text-center">
        {/* Bismillah */}
        <p className="font-arabic text-xl text-brand-sand/90 sm:text-2xl animate-splash-fade">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>

        {/* Glowing Logo Emblem */}
        <div className="relative my-8 flex items-center justify-center">
          <div className="absolute h-36 w-36 rounded-full border border-brand-gold/25 animate-ping-slow" />
          <div className="absolute h-32 w-32 rounded-full border border-brand-gold/40 bg-brand-emerald/60 shadow-[0_0_50px_rgba(227,193,122,0.22)]" />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-brand-deep/80 p-3 ring-1 ring-brand-gold/50">
            <Image
              src="/assets/ramadhan-mosque-logo.png"
              alt={t("home.brand")}
              width={96}
              height={96}
              priority
              className="h-full w-full object-contain drop-shadow-[0_0_16px_rgba(252,211,77,0.35)]"
            />
          </div>
        </div>

        {/* Brand & Tagline */}
        <h1 className="font-display text-4xl tracking-tight text-white sm:text-5xl">
          {t("home.brand")}
        </h1>
        <p className="mt-2 text-xs uppercase tracking-[0.28em] text-brand-sand/80 sm:text-sm">
          {t("splash.tagline")}
        </p>

        {/* Progress Bar */}
        <div className="mt-8 w-52 overflow-hidden rounded-full bg-white/10 p-[2px]">
          <div className="h-1.5 rounded-full bg-gradient-to-r from-brand-teal via-brand-gold to-brand-sand animate-splash-progress" />
        </div>
        <p className="mt-3 text-[11px] uppercase tracking-[0.25em] text-slate-400">
          {t("splash.loading")}
        </p>
      </div>
    </div>
  );
}
