"use client";

import { useEffect, useState } from "react";
import { FiMinus, FiRotateCcw, FiVolume2, FiVolumeX } from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { toBanglaDigits } from "../../lib/i18n-utils";

type DhikrPreset = {
  id: string;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  meaningBn: string;
  defaultTarget: number;
};

const DHIKR_PRESETS: DhikrPreset[] = [
  {
    id: "subhanallah",
    arabic: "سُبْحَانَ اللَّهِ",
    transliteration: "SubhanAllah",
    meaningEn: "Glory be to Allah",
    meaningBn: "আল্লাহ পবিত্র",
    defaultTarget: 33
  },
  {
    id: "alhamdulillah",
    arabic: "الْحَمْدُ لِلَّهِ",
    transliteration: "Alhamdulillah",
    meaningEn: "All praise is for Allah",
    meaningBn: "সমস্ত প্রশংসা আল্লাহর",
    defaultTarget: 33
  },
  {
    id: "allahuakbar",
    arabic: "اللَّهُ أَكْبَرُ",
    transliteration: "Allahu Akbar",
    meaningEn: "Allah is the Greatest",
    meaningBn: "আল্লাহ সর্বশ্রেষ্ঠ",
    defaultTarget: 34
  },
  {
    id: "astaghfirullah",
    arabic: "أَسْتَغْفِرُ اللَّهَ",
    transliteration: "Astaghfirullah",
    meaningEn: "I seek forgiveness from Allah",
    meaningBn: "আমি আল্লাহর কাছে ক্ষমা চাই",
    defaultTarget: 100
  },
  {
    id: "tahlil",
    arabic: "لَا إِلَٰهَ إِلَّا اللَّهُ",
    transliteration: "La ilaha illallah",
    meaningEn: "There is no deity except Allah",
    meaningBn: "আল্লাহ ছাড়া কোনো উপাস্য নেই",
    defaultTarget: 100
  }
];

export default function TasbihPage() {
  const { lang } = useLang();
  const [count, setCount] = useState(0);
  const [target, setTarget] = useState(33);
  const [selectedDhikr, setSelectedDhikr] = useState<DhikrPreset>(DHIKR_PRESETS[0]);
  const [hapticEnabled, setHapticEnabled] = useState(true);

  useEffect(() => {
    const savedCount = localStorage.getItem("tasbih_count");
    if (savedCount) {
      const parsed = parseInt(savedCount, 10);
      if (!Number.isNaN(parsed)) setCount(parsed);
    }
  }, []);

  const increment = () => {
    const newCount = count + 1;
    setCount(newCount);
    localStorage.setItem("tasbih_count", newCount.toString());

    if (hapticEnabled && navigator.vibrate) {
      if (target > 0 && newCount % target === 0) {
        navigator.vibrate([100, 50, 100]);
      } else {
        navigator.vibrate(20);
      }
    }
  };

  const decrement = () => {
    if (count > 0) {
      const newCount = count - 1;
      setCount(newCount);
      localStorage.setItem("tasbih_count", newCount.toString());
      if (hapticEnabled && navigator.vibrate) navigator.vibrate(20);
    }
  };

  const reset = () => {
    if (
      count === 0 ||
      confirm(lang === "bn" ? "আপনি কি গণনা রিসেট করতে চান?" : "Are you sure you want to reset?")
    ) {
      setCount(0);
      localStorage.setItem("tasbih_count", "0");
      if (hapticEnabled && navigator.vibrate) navigator.vibrate(50);
    }
  };

  const selectPreset = (preset: DhikrPreset) => {
    setSelectedDhikr(preset);
    setTarget(preset.defaultTarget);
  };

  const cycleCount =
    target === 0 ? count : count % target === 0 && count > 0 ? target : count % target;
  const completedCycles = target > 0 ? Math.floor(count / target) : 0;
  const ringCircumference = 2 * Math.PI * 45;
  const progressRatio = target > 0 ? cycleCount / target : 1;
  const ringOffset = ringCircumference * (1 - progressRatio);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10 pb-28 sm:px-6">
      {/* Header */}
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
          {lang === "bn" ? "ডিজিটাল তাসবিহ" : "Digital Dhikr Counter"}
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold text-white sm:text-5xl">
          {lang === "bn" ? "তাসবিহ" : "Tasbih"}
        </h1>
      </header>

      {/* Dhikr Selector Pills */}
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        {DHIKR_PRESETS.map((preset) => {
          const active = selectedDhikr.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => selectPreset(preset)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                  : "border-white/10 bg-brand-deep/70 text-slate-300 hover:border-brand-gold/40 hover:text-white"
              }`}
            >
              {preset.transliteration}
            </button>
          );
        })}
      </div>

      {/* Selected Dhikr Banner */}
      <div className="w-full rounded-3xl border border-brand-gold/20 bg-brand-deep/65 px-5 py-4 text-center shadow-xl backdrop-blur">
        <p className="font-arabic text-3xl leading-relaxed text-brand-sand sm:text-4xl">
          {selectedDhikr.arabic}
        </p>
        <p className="mt-1 text-xs text-slate-300">
          {lang === "bn" ? selectedDhikr.meaningBn : selectedDhikr.meaningEn}
        </p>
      </div>

      {/* Main Interactive Counter Dial */}
      <button
        type="button"
        onClick={increment}
        aria-label={lang === "bn" ? "তাসবিহ গণনা করুন" : "Tap to increment Tasbih count"}
        className="group relative flex h-72 w-72 select-none flex-col items-center justify-center rounded-full border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/75 via-brand-deep/90 to-brand-deep shadow-[0_0_60px_rgba(227,193,122,0.12)] transition-transform duration-150 active:scale-95 sm:h-80 sm:w-80"
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 p-2" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2.5"
          />
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="url(#tasbihGoldGradient)"
            strokeWidth="3.2"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringOffset}
            strokeLinecap="round"
            className="transition-all duration-300"
          />
          <defs>
            <linearGradient id="tasbihGoldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#66C3B1" />
              <stop offset="100%" stopColor="#FCD34D" />
            </linearGradient>
          </defs>
        </svg>

        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-teal">
          {target > 0
            ? `${lang === "bn" ? "টার্গেট" : "Target"} ${lang === "bn" ? toBanglaDigits(target) : target}`
            : lang === "bn"
              ? "অসীম"
              : "Free Count"}
        </span>

        <span className="my-1 font-display text-7xl font-bold tabular-nums tracking-tight text-white drop-shadow-xl sm:text-8xl">
          {lang === "bn" ? toBanglaDigits(cycleCount) : cycleCount}
        </span>

        <div className="mt-1 flex items-center gap-3 text-xs text-slate-300">
          <span>
            {lang === "bn" ? "মোট:" : "Total:"}{" "}
            <strong className="text-brand-gold tabular-nums">
              {lang === "bn" ? toBanglaDigits(count) : count}
            </strong>
          </span>
          {target > 0 && (
            <>
              <span className="text-white/20">•</span>
              <span>
                {lang === "bn" ? "চক্র:" : "Cycles:"}{" "}
                <strong className="text-brand-teal tabular-nums">
                  {lang === "bn" ? toBanglaDigits(completedCycles) : completedCycles}
                </strong>
              </span>
            </>
          )}
        </div>

        <span className="mt-4 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-400 transition group-hover:border-brand-gold/30 group-hover:text-brand-sand">
          {lang === "bn" ? "ট্যাপ করুন" : "Tap anywhere"}
        </span>
      </button>

      {/* Target Presets + Action Controls */}
      <div className="flex w-full max-w-sm flex-col gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-brand-deep/60 p-2">
          <span className="pl-2 text-xs font-medium text-slate-400">
            {lang === "bn" ? "টার্গেট:" : "Target:"}
          </span>
          <div className="flex gap-1.5">
            {[33, 34, 99, 100, 0].map((val) => {
              const active = target === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTarget(val)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-brand-gold text-brand-deep shadow-sm"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {val === 0 ? "∞" : lang === "bn" ? toBanglaDigits(val) : val}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={decrement}
            aria-label="Decrease count"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-brand-deep/70 text-slate-300 transition hover:border-brand-gold/40 hover:text-white active:scale-95"
          >
            <FiMinus className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setHapticEnabled((v) => !v)}
            aria-label="Toggle vibration"
            className={`flex h-12 items-center gap-2 rounded-2xl border px-4 text-xs font-semibold transition ${
              hapticEnabled
                ? "border-brand-teal/40 bg-brand-teal/15 text-brand-teal"
                : "border-white/10 bg-brand-deep/70 text-slate-400"
            }`}
          >
            {hapticEnabled ? <FiVolume2 className="h-4 w-4" /> : <FiVolumeX className="h-4 w-4" />}
            <span>{lang === "bn" ? "ভাইব্রেশন" : "Haptic"}</span>
          </button>

          <button
            type="button"
            onClick={reset}
            aria-label="Reset count"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10 text-red-300 transition hover:bg-red-500/20 active:scale-95"
          >
            <FiRotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
