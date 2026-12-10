"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiAward,
  FiBookOpen,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiGift,
  FiHeart,
  FiMinus,
  FiMoon,
  FiPlus,
  FiStar,
  FiX
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { loadJSON, saveJSON } from "../../lib/storage";
import { toBanglaDigits } from "../../lib/i18n-utils";

type DayStatus = "none" | "fasted" | "missed";

type NightChecklist = {
  qiyam: boolean;
  quran: boolean;
  dua: boolean;
  sadaqah: boolean;
};

type JourneyState = {
  days: Record<number, DayStatus>;
  lastTenNights: Record<number, NightChecklist>;
  extraQaza: number;
  completedQaza: number;
};

const JOURNEY_KEY = "rramadhan_30day_journey_v1";

const DEFAULT_NIGHT: NightChecklist = {
  qiyam: false,
  quran: false,
  dua: false,
  sadaqah: false
};

const DEFAULT_STATE: JourneyState = {
  days: {},
  lastTenNights: {},
  extraQaza: 0,
  completedQaza: 0
};

function getNextEidAlFitrDate(fromDate = new Date()): Date {
  // Scan forward day-by-day (up to 370 days) using Umm al-Qura Islamic calendar to find next 1 Shawwal (month 10, day 1)
  const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
    month: "numeric",
    day: "numeric"
  });

  const cursor = new Date(fromDate);
  cursor.setHours(0, 0, 0, 0);

  for (let i = 0; i < 370; i++) {
    const parts = fmt.formatToParts(cursor);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    if (month === 10 && day === 1 && cursor.getTime() > fromDate.getTime()) {
      return cursor;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const fallback = new Date(fromDate);
  fallback.setDate(fallback.getDate() + 30);
  return fallback;
}

export default function JourneyPage() {
  const { lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<JourneyState>(DEFAULT_STATE);
  const [selectedNight, setSelectedNight] = useState<number>(21);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setMounted(true);
    const saved = loadJSON<JourneyState>(JOURNEY_KEY);
    if (saved) {
      setState({
        days: saved.days ?? {},
        lastTenNights: saved.lastTenNights ?? {},
        extraQaza: saved.extraQaza ?? 0,
        completedQaza: saved.completedQaza ?? 0
      });
    }
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const persist = (next: JourneyState) => {
    setState(next);
    saveJSON(JOURNEY_KEY, next);
  };

  const cycleDayStatus = (day: number) => {
    const current = state.days[day] ?? "none";
    const nextStatus: DayStatus =
      current === "none" ? "fasted" : current === "fasted" ? "missed" : "none";
    persist({
      ...state,
      days: { ...state.days, [day]: nextStatus }
    });
  };

  const toggleNightTask = (night: number, task: keyof NightChecklist) => {
    const current = state.lastTenNights[night] ?? { ...DEFAULT_NIGHT };
    persist({
      ...state,
      lastTenNights: {
        ...state.lastTenNights,
        [night]: { ...current, [task]: !current[task] }
      }
    });
  };

  const fastedCount = useMemo(
    () => Object.values(state.days).filter((s) => s === "fasted").length,
    [state.days]
  );

  const missedThisRamadan = useMemo(
    () => Object.values(state.days).filter((s) => s === "missed").length,
    [state.days]
  );

  const totalQazaOwed = missedThisRamadan + state.extraQaza;
  const remainingQaza = Math.max(0, totalQazaOwed - state.completedQaza);

  const eidCountdown = useMemo(() => {
    if (!mounted) return { days: "--", hours: "--", minutes: "--", seconds: "--", dateLabel: "" };
    const eidDate = getNextEidAlFitrDate(now);
    const diff = Math.max(0, eidDate.getTime() - now.getTime());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);
    const dateLabel = eidDate.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
    return {
      days: String(days).padStart(2, "0"),
      hours: String(hours).padStart(2, "0"),
      minutes: String(minutes).padStart(2, "0"),
      seconds: String(seconds).padStart(2, "0"),
      dateLabel
    };
  }, [mounted, now, lang]);

  const progressPercent = Math.round((fastedCount / 30) * 100);

  const ashras = [
    {
      title: lang === "bn" ? "১ম আশরা: রহমত (১–১০)" : "1st Ashra: Mercy (1–10)",
      start: 1,
      end: 10
    },
    {
      title: lang === "bn" ? "২য় আশরা: মাগফিরাত (১১–২০)" : "2nd Ashra: Forgiveness (11–20)",
      start: 11,
      end: 20
    },
    {
      title: lang === "bn" ? "৩য় আশরা: নাজাত (২১–৩০)" : "3rd Ashra: Refuge (21–30)",
      start: 21,
      end: 30
    }
  ];

  const activeNightData = state.lastTenNights[selectedNight] ?? DEFAULT_NIGHT;
  const oddNights = new Set([21, 23, 25, 27, 29]);

  const lastTenDoneCount = useMemo(() => {
    let count = 0;
    for (let n = 21; n <= 30; n++) {
      const entry = state.lastTenNights[n];
      if (entry && (entry.qiyam || entry.quran || entry.dua || entry.sadaqah)) {
        count += 1;
      }
    }
    return count;
  }, [state.lastTenNights]);

  const formatNum = (val: string | number) =>
    lang === "bn" ? toBanglaDigits(String(val)) : String(val);

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header + Eid Countdown Banner */}
      <section className="relative overflow-hidden rounded-[2rem] border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/65 via-brand-deep/90 to-brand-deep p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-gold/10 blur-3xl" />

        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
              {lang === "bn" ? "৩০ দিনের রমাদান জার্নি" : "30-Day Spiritual Tracker"}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
              {lang === "bn" ? "রমাদান জার্নি ও ঈদ কাউন্টডাউন" : "Ramadan Journey"}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300 sm:text-base">
              {lang === "bn"
                ? "প্রতিদিনের রোজা, শেষ ১০ রাতের ইবাদত, কাজা রোজা এবং ঈদুল ফিতরের কাউন্টডাউন এক জায়গায় ট্র্যাক করুন।"
                : "Track your 30 fasts, Last 10 Nights of Laylatul Qadr, Qaza fasts, and countdown to Eid-ul-Fitr."}
            </p>
          </div>

          {/* Eid-ul-Fitr Countdown Card */}
          <div className="rounded-2xl border border-brand-gold/30 bg-brand-deep/80 p-5 shadow-inner">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-brand-gold">
                <FiMoon className="h-3.5 w-3.5" />
                {lang === "bn" ? "ঈদুল ফিতর বাকি" : "Eid-ul-Fitr Countdown"}
              </span>
              {eidCountdown.dateLabel && (
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] text-brand-sand">
                  {eidCountdown.dateLabel}
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {(
                [
                  [eidCountdown.days, lang === "bn" ? "দিন" : "Days"],
                  [eidCountdown.hours, lang === "bn" ? "ঘণ্টা" : "Hours"],
                  [eidCountdown.minutes, lang === "bn" ? "মিনিট" : "Mins"],
                  [eidCountdown.seconds, lang === "bn" ? "সেকেন্ড" : "Secs"]
                ] as const
              ).map(([val, label]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-2.5"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-white sm:text-3xl">
                    {formatNum(val)}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 30-Day Visual Journey Grid */}
      <section className="flex flex-col gap-6 rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-5 shadow-xl backdrop-blur sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {lang === "bn" ? "৩০ দিনের রোজা বোর্ড" : "30-Day Fasting Board"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn"
                ? "যেকোনো দিনে ট্যাপ করে স্ট্যাটাস বদলান: রাখা হয়েছে (✓) → কাজা (✕) → খালি"
                : "Tap any day to cycle: Fasted (✓) → Missed / Qaza (✕) → Unmarked"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full border border-brand-teal/35 bg-brand-teal/15 px-3.5 py-1 text-xs font-bold text-brand-teal">
              {formatNum(fastedCount)} / {formatNum(30)} {lang === "bn" ? "দিন" : "days"} (
              {formatNum(progressPercent)}%)
            </span>
          </div>
        </div>

        {/* Overall 30-day progress bar */}
        <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* 3 Ashras */}
        <div className="grid gap-5 lg:grid-cols-3">
          {ashras.map((ashra) => (
            <div
              key={ashra.start}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
            >
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-sand">
                {ashra.title}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }, (_, i) => ashra.start + i).map((day) => {
                  const status = state.days[day] ?? "none";
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => cycleDayStatus(day)}
                      aria-label={`Ramadan Day ${day}: ${status}`}
                      className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                        status === "fasted"
                          ? "border-brand-teal bg-brand-teal/20 text-brand-teal shadow-[0_0_14px_rgba(102,195,177,0.2)]"
                          : status === "missed"
                            ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                            : "border-white/10 bg-brand-deep/70 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                      }`}
                    >
                      <span className="tabular-nums">{formatNum(day)}</span>
                      <span className="mt-0.5 text-[10px]">
                        {status === "fasted" ? (
                          <FiCheck className="h-3 w-3" />
                        ) : status === "missed" ? (
                          <FiX className="h-3 w-3" />
                        ) : (
                          "·"
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom 2-Col: Last 10 Nights + Qaza Fast Tracker */}
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Last 10 Nights (Laylatul Qadr) */}
        <section className="flex flex-col gap-5 rounded-3xl border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/85 to-brand-deep p-5 shadow-xl backdrop-blur sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold">
                <FiStar className="h-3.5 w-3.5" />
                {lang === "bn" ? "লাইলাতুল কদর" : "Laylatul Qadr"}
              </span>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {lang === "bn" ? "শেষ ১০ রাতের ইবাদত" : "Last 10 Nights Tracker"}
              </h2>
            </div>
            <span className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-xs font-bold text-brand-sand">
              {formatNum(lastTenDoneCount)} / {formatNum(10)}{" "}
              {lang === "bn" ? "রাত সক্রিয়" : "nights active"}
            </span>
          </div>

          {/* Night Selector Pills (21–30) */}
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }, (_, i) => 21 + i).map((night) => {
              const isOdd = oddNights.has(night);
              const isSelected = selectedNight === night;
              const entry = state.lastTenNights[night];
              const hasAny = entry && (entry.qiyam || entry.quran || entry.dua || entry.sadaqah);

              return (
                <button
                  key={night}
                  type="button"
                  onClick={() => setSelectedNight(night)}
                  className={`relative flex flex-col items-center justify-center rounded-xl border py-2.5 text-xs font-bold transition ${
                    isSelected
                      ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                      : hasAny
                        ? "border-brand-teal/50 bg-brand-teal/15 text-brand-teal"
                        : "border-white/10 bg-brand-deep/70 text-slate-300 hover:border-brand-gold/40"
                  }`}
                >
                  {isOdd && (
                    <FiStar
                      className={`mb-0.5 h-3 w-3 ${
                        isSelected ? "text-brand-deep" : "text-brand-gold"
                      }`}
                    />
                  )}
                  <span className="tabular-nums">
                    {lang === "bn" ? `রাত ${toBanglaDigits(night)}` : `Night ${night}`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Night Checklist */}
          <div className="rounded-2xl border border-white/10 bg-brand-deep/75 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                {lang === "bn"
                  ? `${toBanglaDigits(selectedNight)}তম রাতের আমল`
                  : `Night ${selectedNight} Checklist`}
              </p>
              {oddNights.has(selectedNight) && (
                <span className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold text-brand-gold">
                  {lang === "bn" ? "বিজোড় রাত ★" : "Odd Night ★"}
                </span>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  ["qiyam", lang === "bn" ? "কিয়াম / তাহাজ্জুদ" : "Qiyam / Tahajjud", FiMoon],
                  ["quran", lang === "bn" ? "কুরআন তিলাওয়াত" : "Quran Recitation", FiBookOpen],
                  ["dua", lang === "bn" ? "লাইলাতুল কদর দোয়া" : "Laylatul Qadr Dua", FiHeart],
                  ["sadaqah", lang === "bn" ? "সদকা / দান" : "Sadaqah / Charity", FiGift]
                ] as const
              ).map(([taskKey, label, Icon]) => {
                const done = activeNightData[taskKey];
                return (
                  <button
                    key={taskKey}
                    type="button"
                    onClick={() => toggleNightTask(selectedNight, taskKey)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left text-xs font-semibold transition sm:text-sm ${
                      done
                        ? "border-brand-teal/60 bg-brand-teal/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-brand-gold/35"
                    }`}
                  >
                    {done ? (
                      <FiCheckCircle className="h-4 w-4 shrink-0 text-brand-teal" />
                    ) : (
                      <Icon className="h-4 w-4 shrink-0 text-brand-sand" />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Qaza Fast Tracker */}
        <section className="flex flex-col justify-between gap-5 rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-5 shadow-xl backdrop-blur sm:p-7">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30">
                <FiClock className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {lang === "bn" ? "কাজা রোজা ট্র্যাকার" : "Qaza Fast Tracker"}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === "bn"
                    ? "মিস হওয়া ও পূর্বের বাকি রোজা হিসাব রাখুন"
                    : "Track missed Ramadan & previous Qaza fasts"}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-brand-gold/25 bg-brand-gold/10 p-5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-sand">
                {lang === "bn" ? "মোট বাকি কাজা রোজা" : "Remaining Qaza Fasts"}
              </p>
              <p className="mt-1 font-display text-5xl font-bold tabular-nums text-white">
                {formatNum(remainingQaza)}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {lang === "bn"
                  ? `এই রমাদান (${toBanglaDigits(missedThisRamadan)}) + পূর্বের (${toBanglaDigits(state.extraQaza)}) − আদায় (${toBanglaDigits(state.completedQaza)})`
                  : `This Ramadan (${missedThisRamadan}) + Previous (${state.extraQaza}) − Made up (${state.completedQaza})`}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {/* Previous / Extra Qaza */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
              <span className="text-xs font-medium text-slate-200">
                {lang === "bn" ? "পূর্বের বাকি রোজা" : "Previous Qaza Owed"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    persist({ ...state, extraQaza: Math.max(0, state.extraQaza - 1) })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-brand-deep/80 text-white hover:border-brand-gold/40"
                >
                  <FiMinus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[28px] text-center text-sm font-bold tabular-nums text-brand-sand">
                  {formatNum(state.extraQaza)}
                </span>
                <button
                  type="button"
                  onClick={() => persist({ ...state, extraQaza: state.extraQaza + 1 })}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-brand-deep/80 text-white hover:border-brand-gold/40"
                >
                  <FiPlus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Completed Qaza */}
            <div className="flex items-center justify-between rounded-2xl border border-brand-teal/25 bg-brand-teal/10 px-4 py-3">
              <span className="text-xs font-medium text-white">
                {lang === "bn" ? "আদায়কৃত কাজা রোজা" : "Qaza Fasts Made Up"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    persist({ ...state, completedQaza: Math.max(0, state.completedQaza - 1) })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-brand-deep/80 text-white hover:border-brand-teal/50"
                >
                  <FiMinus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[28px] text-center text-sm font-bold tabular-nums text-brand-teal">
                  {formatNum(state.completedQaza)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    persist({
                      ...state,
                      completedQaza: Math.min(totalQazaOwed, state.completedQaza + 1)
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-teal/40 bg-brand-teal text-brand-deep"
                >
                  <FiPlus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <FiAward className="h-4 w-4 shrink-0 text-brand-gold" />
            <span>
              {lang === "bn"
                ? "সব ডেটা আপনার ডিভাইসে স্বয়ংক্রিয়ভাবে সেভ থাকে।"
                : "All progress is saved automatically on your device."}
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
