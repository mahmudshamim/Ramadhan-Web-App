"use client";

import { useEffect, useRef, useState } from "react";
import { FiMinus, FiRotateCcw, FiVolume2, FiVolumeX } from "react-icons/fi";
import PageHero from "../../components/PageHero";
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
  const [showResetModal, setShowResetModal] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTickSound = (isCycleComplete = false) => {
    if (!hapticEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }

      const now = ctx.currentTime;

      if (isCycleComplete) {
        // Warm, calming harmonic bell on completing a round
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.06);
          gain.gain.setValueAtTime(0.001, now + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.06 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.06 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 0.38);
        });
      } else {
        // Natural wooden Tasbih bead click: filtered transient + soft warm body thud
        const bufferSize = Math.floor(ctx.sampleRate * 0.016);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
        }

        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1950, now);
        filter.Q.setValueAtTime(2.6, now);

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.28, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);

        // Soft wooden body resonance
        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = "sine";
        bodyOsc.frequency.setValueAtTime(260, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(95, now + 0.025);
        bodyGain.gain.setValueAtTime(0.14, now);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.032);
      }
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  };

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

    const isCycleComplete = target > 0 && newCount % target === 0;
    playTickSound(isCycleComplete);

    if (hapticEnabled && navigator.vibrate) {
      if (isCycleComplete) {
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
      playTickSound(false);
      if (hapticEnabled && navigator.vibrate) navigator.vibrate(20);
    }
  };

  const reset = () => {
    if (count === 0) return;
    setShowResetModal(true);
  };

  const confirmReset = () => {
    setCount(0);
    localStorage.setItem("tasbih_count", "0");
    setShowResetModal(false);
    if (hapticEnabled && navigator.vibrate) navigator.vibrate(50);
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
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center gap-6 px-4 py-10 pb-28 sm:px-6">
      {/* Header */}
      <PageHero
        badge={lang === "bn" ? "ডিজিটাল তাসবিহ" : "Digital Dhikr Counter"}
        title={lang === "bn" ? "তাসবিহ" : "Tasbih"}
        subtitle={
          lang === "bn"
            ? "শান্ত সাউন্ড ও ভাইব্রেশনসহ প্রতিদিনের যিকির গণনা করুন।"
            : "Count your daily dhikr with gentle sound and tactile feedback."
        }
      />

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
            aria-label="Toggle sound and vibration"
            className={`flex h-12 items-center gap-2 rounded-2xl border px-4 text-xs font-semibold transition ${
              hapticEnabled
                ? "border-brand-teal/40 bg-brand-teal/15 text-brand-teal"
                : "border-white/10 bg-brand-deep/70 text-slate-400"
            }`}
          >
            {hapticEnabled ? <FiVolume2 className="h-4 w-4" /> : <FiVolumeX className="h-4 w-4" />}
            <span>{lang === "bn" ? "সাউন্ড" : "Sound"}</span>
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

      {/* Custom Reset Confirmation Modal */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowResetModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: "#061816" }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-red-500/30 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-red-500/15 blur-2xl"
            />
            <div
              style={{
                backgroundColor: "rgba(239, 68, 68, 0.15)",
                borderColor: "rgba(239, 68, 68, 0.4)",
                color: "#FCA5A5"
              }}
              className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border shadow-inner"
            >
              <FiRotateCcw className="h-6 w-6" />
            </div>
            <h2 className="relative mt-4 font-display text-xl font-bold text-white">
              {lang === "bn" ? "তাসবিহ রিসেট করবেন?" : "Reset Tasbih Count?"}
            </h2>
            <p className="relative mt-2 text-xs leading-relaxed text-slate-300">
              {lang === "bn"
                ? `আপনার বর্তমান গণনা (${toBanglaDigits(count)}) মুছে আবার ০ থেকে শুরু হবে।`
                : `Your current count (${count}) will be cleared and reset to 0.`}
            </p>
            <div className="relative mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-slate-200 transition hover:bg-white/10 active:scale-[0.98]"
              >
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={confirmReset}
                style={{
                  backgroundColor: "#DC2626",
                  boxShadow: "0 10px 24px -6px rgba(220, 38, 38, 0.55)"
                }}
                className="rounded-2xl px-4 py-3 text-xs font-bold text-white transition hover:brightness-110 active:scale-[0.98]"
              >
                {lang === "bn" ? "রিসেট করুন" : "Yes, Reset"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
