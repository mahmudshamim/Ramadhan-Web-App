"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiBell,
  FiBookOpen,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiCloud,
  FiCompass,
  FiHeart,
  FiMoon,
  FiRefreshCw,
  FiStar,
  FiSun,
  FiSunrise,
  FiSunset,
  FiTrendingUp
} from "react-icons/fi";
import { formatTo12Hour, toLocalDateTime, type PrayerTimes } from "../lib/prayerTime";
import { computeStreak, loadIbadat, getTodayKey } from "../lib/tracker";
import { useLang } from "../lib/i18n";
import { toBanglaDigits } from "../lib/i18n-utils";
import WatchFacesWidget from "./WatchFacesWidget";

type HeroCompanionPanelProps = {
  todayTimes: PrayerTimes;
  countdownTarget: string;
  countdownLabelKey: string;
  mounted: boolean;
  reminderSet: boolean;
  onToggleReminder: () => void;
  reminderInfo?: string;
  statusLine?: string;
};

type PrayerSlot = {
  key: keyof Pick<PrayerTimes, "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha">;
  labelKey: string;
  time?: string;
  icon: typeof FiSunrise;
};

type ClockStyle = "digital" | "flip" | "ring" | "compact";

const CLOCK_STYLES: ClockStyle[] = ["digital", "flip", "ring", "compact"];
const CLOCK_STYLE_KEY = "rramadhan_clock_style";

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}`;
}

export default function HeroCompanionPanel({
  todayTimes,
  countdownTarget,
  countdownLabelKey,
  mounted,
  reminderSet,
  onToggleReminder,
  reminderInfo,
  statusLine
}: HeroCompanionPanelProps) {
  const { t, lang } = useLang();
  const [now, setNow] = useState(() => new Date());
  const [ibadahDone, setIbadahDone] = useState(0);
  const [streak, setStreak] = useState(0);
  const [clockStyle, setClockStyle] = useState<ClockStyle>("digital");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CLOCK_STYLE_KEY) as ClockStyle | null;
      if (saved && CLOCK_STYLES.includes(saved)) {
        setClockStyle(saved);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const cycleClockStyle = () => {
    const next = CLOCK_STYLES[(CLOCK_STYLES.indexOf(clockStyle) + 1) % CLOCK_STYLES.length];
    setClockStyle(next);
    try {
      localStorage.setItem(CLOCK_STYLE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const entries = loadIbadat();
    const todayKey = getTodayKey();
    const todayEntry = entries.find((e) => e.date === todayKey);
    const doneCount = todayEntry
      ? [todayEntry.roza, todayEntry.quran, todayEntry.dua].filter(Boolean).length
      : 0;
    setIbadahDone(doneCount);
    setStreak(computeStreak(entries));
  }, [mounted]);

  const prayerSlots: PrayerSlot[] = useMemo(
    () => [
      { key: "Fajr", labelKey: "prayer.fajr", time: todayTimes.Fajr, icon: FiSunrise },
      { key: "Dhuhr", labelKey: "prayer.dhuhr", time: todayTimes.Dhuhr, icon: FiSun },
      { key: "Asr", labelKey: "prayer.asr", time: todayTimes.Asr, icon: FiCloud },
      { key: "Maghrib", labelKey: "prayer.maghrib", time: todayTimes.Maghrib, icon: FiSunset },
      { key: "Isha", labelKey: "prayer.isha", time: todayTimes.Isha, icon: FiMoon }
    ],
    [todayTimes]
  );

  const nextPrayerKey = useMemo(() => {
    if (!mounted) return "Fajr";
    const today = new Date();
    for (const slot of prayerSlots) {
      if (!slot.time) continue;
      const slotDate = toLocalDateTime(today, slot.time);
      if (now.getTime() < slotDate.getTime()) {
        return slot.key;
      }
    }
    return "Fajr";
  }, [mounted, now, prayerSlots]);

  const targetMs = useMemo(() => new Date(countdownTarget).getTime(), [countdownTarget]);
  const remainingMs = Math.max(0, targetMs - now.getTime());
  const countdownText = mounted ? formatCountdown(remainingMs) : "--:--:--";
  const displayCountdown = lang === "bn" ? toBanglaDigits(countdownText) : countdownText;
  const [hhPart = "--", mmPart = "--", ssPart = "--"] = displayCountdown.split(":");
  const totalSecLeft = Math.floor(remainingMs / 1000);
  const compactHrs = Math.floor(totalSecLeft / 3600);
  const compactMins = Math.floor((totalSecLeft % 3600) / 60);
  const compactLabel = mounted
    ? lang === "bn"
      ? `${toBanglaDigits(compactHrs)}ঘ ${toBanglaDigits(compactMins)}মি`
      : `${compactHrs}h ${compactMins}m`
    : "--h --m";
  // Approximate 14h window for ring progress visualization
  const ringProgress = mounted
    ? Math.max(0.06, Math.min(1, 1 - remainingMs / (14 * 3600 * 1000)))
    : 0.5;
  const ringCircumference = 2 * Math.PI * 10;

  const quickLinks = [
    { href: "/quran", label: t("nav.quran"), icon: FiBookOpen },
    { href: "/duas", label: t("nav.duas"), icon: FiHeart },
    { href: "/tasbih", label: t("nav.tasbih"), icon: FiSun },
    { href: "/qibla", label: t("nav.qibla"), icon: FiCompass },
    { href: "/calendar", label: t("nav.calendar"), icon: FiCalendar },
    { href: "/names", label: t("nav.names"), icon: FiStar }
  ];

  const progressPercent = Math.round((ibadahDone / 3) * 100);

  return (
    <div className="relative flex w-full min-w-0 flex-col gap-3.5 overflow-hidden rounded-3xl border border-brand-gold/25 bg-brand-emerald/45 p-4 shadow-2xl backdrop-blur-md sm:gap-4 sm:p-6">
      {/* Header + Top-Right Corner Live Watch */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-brand-gold/80">
            {t("home.todayOverview")}
          </p>
          <p className="mt-0.5 text-xs text-slate-300">{t("home.prayerTimes")}</p>
          <div className="mt-2.5 inline-flex flex-col items-start gap-0.5 rounded-2xl border border-brand-gold/30 bg-brand-deep/80 px-3.5 py-2 shadow-inner sm:flex-row sm:items-center sm:gap-2 sm:rounded-full sm:py-1.5">
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.14em] text-brand-sand sm:text-[10px]">
              <FiClock className="h-3 w-3 shrink-0 text-brand-gold sm:h-3.5 sm:w-3.5" />
              <span>{t(countdownLabelKey)}</span>
            </span>
            <span className="font-mono text-base font-extrabold leading-none text-white sm:text-sm">
              {displayCountdown}
            </span>
          </div>
        </div>

        <div className="sm:pr-4">
          <WatchFacesWidget micro />
        </div>
      </div>

      {/* 5 Daily Prayer Times Strip */}
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
        {prayerSlots.map((slot) => {
          const Icon = slot.icon;
          const isNext = slot.key === nextPrayerKey;
          const formatted = slot.time ? formatTo12Hour(slot.time, lang) : "--:--";
          const [timePart, periodPart] = formatted.split(" ");

          return (
            <div
              key={slot.key}
              className={`flex min-w-[76px] flex-1 snap-start flex-col items-center justify-between rounded-2xl border px-2 py-2 text-center transition-all sm:min-w-0 sm:py-2.5 ${
                isNext
                  ? "border-brand-gold/70 bg-brand-gold/15 shadow-[0_0_20px_rgba(252,211,77,0.18)]"
                  : "border-white/10 bg-brand-deep/60 hover:border-brand-gold/25"
              }`}
            >
              <span
                className={`w-full truncate text-[9px] font-bold uppercase tracking-wider sm:text-[10px] ${
                  isNext ? "text-brand-gold" : "text-slate-400"
                }`}
              >
                {t(slot.labelKey)}
              </span>
              <Icon
                className={`my-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                  isNext ? "text-brand-gold" : "text-brand-teal/80"
                }`}
              />
              <div className="leading-tight">
                <span className="block text-[11px] font-bold text-white sm:text-xs">
                  {timePart || "--:--"}
                </span>
                {periodPart && (
                  <span className="block text-[9px] text-slate-400">{periodPart}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Today's Ibadah Progress & Streak */}
      <Link
        href="/dashboard"
        className="group flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-brand-deep/65 px-3.5 py-3 transition hover:border-brand-gold/40 hover:bg-brand-deep/85 sm:px-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal">
              <FiCheckCircle className="h-4 w-4" />
            </div>
            <p className="text-xs font-semibold text-white">{t("home.dailyProgress")}</p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-brand-gold/25 bg-brand-gold/10 px-2.5 py-1 text-[11px] font-semibold text-brand-sand sm:px-3 sm:text-xs">
            <FiTrendingUp className="h-3.5 w-3.5 shrink-0 text-brand-gold" />
            <span className="whitespace-nowrap">
              {lang === "bn" ? toBanglaDigits(streak) : streak} {t("home.streakDays")}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 pl-[42px]">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="shrink-0 text-[11px] text-slate-300">
            {lang === "bn" ? toBanglaDigits(ibadahDone) : ibadahDone}/
            {lang === "bn" ? toBanglaDigits(3) : 3} {t("home.completed")}
          </span>
        </div>
      </Link>

      {/* Quick Access Grid */}
      <div className="min-w-0 w-full">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
          {t("home.quickAccess")}
        </p>
        <div className="flex w-full min-w-0 snap-x snap-mandatory gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:gap-1.5 sm:overflow-visible sm:pb-0">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex min-w-[70px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-brand-deep/55 px-1.5 py-2 text-center transition hover:border-brand-gold/40 hover:bg-brand-gold/10 sm:min-w-0 sm:px-1 sm:py-2.5"
              >
                <Icon className="h-4 w-4 text-brand-sand transition group-hover:scale-110 group-hover:text-brand-gold" />
                <span className="w-full whitespace-nowrap text-[10px] font-medium tracking-tight text-slate-200 group-hover:text-white">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Iftar Reminder & Live Status Footer */}
      <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleReminder}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] transition-all active:scale-95 ${
              reminderSet
                ? "border border-brand-teal/40 bg-brand-teal/15 text-brand-teal hover:bg-brand-teal/25"
                : "btn-gold hover:scale-[1.02]"
            }`}
          >
            <FiBell className={`h-3.5 w-3.5 ${reminderSet ? "animate-pulse" : ""}`} />
            <span>{reminderSet ? t("reminder.cancel") : t("reminder.set")}</span>
          </button>

          {reminderSet && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-brand-teal">
              <span className="h-2 w-2 rounded-full bg-brand-teal animate-pulse" />
              <span>{reminderInfo || t("reminder.active")}</span>
            </div>
          )}
        </div>

        {!reminderSet && reminderInfo && (
          <p className="text-[11px] text-amber-300/90">{reminderInfo}</p>
        )}

        {statusLine && (
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400/80">
            {statusLine}
          </p>
        )}
      </div>
    </div>
  );
}
