"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  FiActivity,
  FiAward,
  FiBookOpen,
  FiCalendar,
  FiCheckCircle,
  FiCircle,
  FiClock,
  FiCloud,
  FiCompass,
  FiGift,
  FiHeart,
  FiMoon,
  FiStar,
  FiSun,
  FiSunrise,
  FiSunset,
  FiTrendingUp
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { loadSettings } from "../../lib/settings";
import {
  applyPrayerAdjustment,
  fetchPrayerTimes,
  formatTo12Hour,
  toLocalDateTime,
  type PrayerTimes
} from "../../lib/prayerTime";
import { fetchRandomHadith, type HadithData } from "../../lib/hadith-api";
import { getLocalDateKey, loadJSON, saveJSON } from "../../lib/storage";
import { toBanglaDigits } from "../../lib/i18n-utils";

type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

type DailyTracker = {
  date: string;
  prayers: Record<PrayerName, boolean>;
  quran: boolean;
  dua: boolean;
  roza: boolean;
  taraweeh: boolean;
  zikr: boolean;
  sadaqah: boolean;
};

const TRACKER_KEY = "rramadhan_daily_tracker_v1";
const CHECKLIST_TOTAL = 11;

const prayerIcons: Record<PrayerName, typeof FiMoon> = {
  fajr: FiSunrise,
  dhuhr: FiSun,
  asr: FiCloud,
  maghrib: FiSunset,
  isha: FiMoon
};

function countCompletedTasks(entry: DailyTracker) {
  return (
    Object.values(entry.prayers).filter(Boolean).length +
    [entry.quran, entry.dua, entry.roza, entry.taraweeh, entry.zikr, entry.sadaqah].filter(Boolean)
      .length
  );
}

export default function DashboardPage() {
  const { t, lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [today, setToday] = useState<DailyTracker | null>(null);
  const [trackerEntries, setTrackerEntries] = useState<DailyTracker[]>([]);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [jamaatTimes, setJamaatTimes] = useState<Partial<Record<PrayerName, string>>>({});
  const [hadith, setHadith] = useState<HadithData | null>(null);
  const [hijriDate, setHijriDate] = useState<string>("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setMounted(true);
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const allData = loadJSON<DailyTracker[]>(TRACKER_KEY) ?? [];
    setTrackerEntries(allData);
    const key = getLocalDateKey();
    const emptyEntry: DailyTracker = {
      date: key,
      prayers: { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false },
      quran: false,
      dua: false,
      roza: false,
      taraweeh: false,
      zikr: false,
      sadaqah: false
    };
    const savedEntry = allData.find((item) => item.date === key);
    const entry = savedEntry
      ? { ...emptyEntry, ...savedEntry, prayers: { ...emptyEntry.prayers, ...savedEntry.prayers } }
      : emptyEntry;
    setToday(entry);

    const settings = loadSettings();
    setJamaatTimes((settings.jamaatTimes as Partial<Record<PrayerName, string>>) ?? {});
    const lat = settings.lat ?? 23.8103;
    const lon = settings.lon ?? 90.4125;
    fetchPrayerTimes(lat, lon, new Date(), settings.school)
      .then((data) =>
        setPrayerTimes(applyPrayerAdjustment(data.timings, settings.prayerAdjustMin ?? 0))
      )
      .catch(() => setPrayerTimes(null));

    fetchRandomHadith()
      .then(setHadith)
      .catch(() => setHadith(null));

    const todayDate = new Date();
    const dd = String(todayDate.getDate()).padStart(2, "0");
    const mm = String(todayDate.getMonth() + 1).padStart(2, "0");
    const yyyy = todayDate.getFullYear();
    const dateFormatted = `${dd}-${mm}-${yyyy}`;

    fetch(`https://api.aladhan.com/v1/gToH/${dateFormatted}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200 && data.data?.hijri) {
          const h = data.data.hijri;
          setHijriDate(`${h.day} ${h.month.ar} ${h.year}`);
        } else {
          setHijriDate("--");
        }
      })
      .catch(() => setHijriDate("--"));
  }, []);

  const saveTracker = (entry: DailyTracker) => {
    const allData = loadJSON<DailyTracker[]>(TRACKER_KEY) ?? [];
    const filtered = allData.filter((item) => item.date !== entry.date);
    const result = [...filtered, entry].sort((a, b) => a.date.localeCompare(b.date));
    saveJSON(TRACKER_KEY, result);
    setTrackerEntries(result);
  };

  const togglePrayer = (prayer: PrayerName) => {
    if (!today) return;
    const updated = { ...today, prayers: { ...today.prayers, [prayer]: !today.prayers[prayer] } };
    setToday(updated);
    saveTracker(updated);
  };

  const toggleActivity = (field: "quran" | "dua" | "roza" | "taraweeh" | "zikr" | "sadaqah") => {
    if (!today) return;
    const updated = { ...today, [field]: !today[field] };
    setToday(updated);
    saveTracker(updated);
  };

  const completedTasksCount = useMemo(() => (today ? countCompletedTasks(today) : 0), [today]);

  const completionPercentage = useMemo(() => {
    return Math.round((completedTasksCount / CHECKLIST_TOTAL) * 100);
  }, [completedTasksCount]);

  const prayersDoneCount = useMemo(
    () => (today ? Object.values(today.prayers).filter(Boolean).length : 0),
    [today]
  );

  const fastingStreak = useMemo(() => {
    const fastingDates = new Set(
      trackerEntries.filter((entry) => entry.roza).map((entry) => entry.date)
    );
    const cursor = new Date();
    if (!fastingDates.has(getLocalDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);

    let streak = 0;
    while (fastingDates.has(getLocalDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [trackerEntries]);

  const monthlyProgress = useMemo(() => {
    const todayDate = new Date();
    const todayKey = getLocalDateKey(todayDate);
    const monthKey = todayKey.slice(0, 7);
    const completed = trackerEntries
      .filter((entry) => entry.date.startsWith(monthKey) && entry.date <= todayKey)
      .reduce((total, entry) => total + countCompletedTasks(entry), 0);
    return Math.min(100, Math.round((completed / (todayDate.getDate() * CHECKLIST_TOTAL)) * 100));
  }, [trackerEntries]);

  const prayers: { name: PrayerName; label: string; time?: string }[] = [
    { name: "fajr", label: lang === "bn" ? "ফজর" : "Fajr", time: prayerTimes?.Fajr },
    { name: "dhuhr", label: lang === "bn" ? "যুহর" : "Dhuhr", time: prayerTimes?.Dhuhr },
    { name: "asr", label: lang === "bn" ? "আসর" : "Asr", time: prayerTimes?.Asr },
    { name: "maghrib", label: lang === "bn" ? "মাগরিব" : "Maghrib", time: prayerTimes?.Maghrib },
    { name: "isha", label: lang === "bn" ? "ইশা" : "Isha", time: prayerTimes?.Isha }
  ];

  const { nextPrayer, countdown, countdownMode, sortedPrayers } = useMemo(() => {
    if (!prayerTimes) {
      return {
        nextPrayer: null,
        countdown: null,
        countdownMode: "waqt" as "waqt" | "jamaat",
        sortedPrayers: prayers
      };
    }

    const todayDate = new Date();
    const prayerEntries = prayers
      .filter((p) => p.time)
      .map((p) => {
        const dt = toLocalDateTime(todayDate, p.time!);
        return { ...p, dateTime: dt, remaining: dt.getTime() - now.getTime() };
      });

    const upcoming = prayerEntries.filter((p) => p.remaining > 0);
    const next = upcoming.length > 0 ? upcoming[0] : null;

    let countdownStr: string | null = null;
    let mode: "waqt" | "jamaat" = "waqt";
    if (next) {
      let remainingMs = next.remaining;
      const jamaat = jamaatTimes[next.name];
      if (jamaat) {
        const jamaatDateTime = toLocalDateTime(todayDate, jamaat);
        const jamaatRemaining = jamaatDateTime.getTime() - now.getTime();
        if (jamaatRemaining > 0) {
          remainingMs = jamaatRemaining;
          mode = "jamaat";
        }
      }

      const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      countdownStr = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    const sorted = [...prayers].sort((a, b) => {
      if (!a.time || !b.time) return 0;
      const aTime = toLocalDateTime(todayDate, a.time).getTime();
      const bTime = toLocalDateTime(todayDate, b.time).getTime();
      const aUpcoming = aTime > now.getTime();
      const bUpcoming = bTime > now.getTime();
      if (aUpcoming && !bUpcoming) return -1;
      if (!aUpcoming && bUpcoming) return 1;
      return aTime - bTime;
    });

    return { nextPrayer: next, countdown: countdownStr, countdownMode: mode, sortedPrayers: sorted };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayerTimes, now, lang, jamaatTimes]);

  const quickLinks = [
    { href: "/quran", icon: FiBookOpen, label: lang === "bn" ? "কুরআন" : "Quran" },
    { href: "/qibla", icon: FiCompass, label: lang === "bn" ? "কিবলা" : "Qibla" },
    { href: "/calendar", icon: FiCalendar, label: lang === "bn" ? "ক্যালেন্ডার" : "Calendar" },
    { href: "/tasbih", icon: FiActivity, label: lang === "bn" ? "তাসবিহ" : "Tasbih" }
  ];

  const activities = [
    { key: "roza", label: t("dashboard.roza"), icon: FiMoon },
    { key: "quran", label: t("dashboard.quran"), icon: FiBookOpen },
    { key: "dua", label: t("dashboard.dua"), icon: FiHeart },
    { key: "taraweeh", label: t("dashboard.taraweeh"), icon: FiStar },
    { key: "zikr", label: t("dashboard.zikr"), icon: FiSun },
    { key: "sadaqah", label: t("dashboard.sadaqah"), icon: FiGift }
  ] as const;

  const isPrayerPassed = (time?: string) => {
    if (!time) return false;
    const dt = toLocalDateTime(new Date(), time);
    return now.getTime() > dt.getTime();
  };

  const isNextPrayer = (name: PrayerName) => nextPrayer?.name === name;

  const formattedClock = mounted
    ? now.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })
    : "--:--:--";

  const ringCircumference = 2 * Math.PI * 22;
  const ringOffset = ringCircumference - (completionPercentage / 100) * ringCircumference;

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-8 sm:gap-8 sm:px-6 sm:py-12">
      {/* Top Hero Banner + Next Prayer */}
      <section className="relative overflow-hidden rounded-[2rem] border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/60 via-brand-deep/90 to-brand-deep p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-gold/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-brand-teal/10 blur-3xl" />

        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          {/* Left: Title + Live Date & Clock Pills */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-xs font-medium text-brand-sand">
                <FiCalendar className="h-3.5 w-3.5 text-brand-gold" />
                {hijriDate || (lang === "bn" ? "লোড হচ্ছে..." : "Loading Hijri...")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-brand-deep/75 px-3 py-1 text-xs font-medium tabular-nums text-slate-200">
                <FiClock className="h-3.5 w-3.5 text-brand-teal" />
                {formattedClock}
              </span>
            </div>

            <h1 className="font-display text-3xl text-white sm:text-4xl lg:text-5xl">
              {t("dashboard.title")}
            </h1>
            <p className="max-w-xl text-sm text-slate-300 sm:text-base">{t("dashboard.subtitle")}</p>
          </div>

          {/* Right: Next Prayer Highlight Card */}
          {nextPrayer ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand-gold/30 bg-brand-deep/75 p-5 shadow-inner sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-brand-gold/35 bg-brand-gold/15 text-brand-gold shadow-[0_0_24px_rgba(252,211,77,0.15)]">
                  {(() => {
                    const Icon = prayerIcons[nextPrayer.name];
                    return <Icon className="h-7 w-7" />;
                  })()}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold/80">
                    {lang === "bn" ? "পরবর্তী নামাজ" : "Next Prayer"}
                  </p>
                  <h2 className="font-display text-2xl text-white sm:text-3xl">{nextPrayer.label}</h2>
                  <p className="mt-0.5 text-xs text-slate-300">
                    {lang === "bn" ? "ওয়াক্ত" : "Waqt"} {formatTo12Hour(nextPrayer.time!, lang)}
                    {jamaatTimes[nextPrayer.name]
                      ? ` • ${lang === "bn" ? "জামাত" : "Jamaat"} ${formatTo12Hour(jamaatTimes[nextPrayer.name]!, lang)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-start border-t border-white/10 pt-3 sm:items-end sm:border-t-0 sm:pt-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-sand/80">
                  {lang === "bn"
                    ? countdownMode === "jamaat"
                      ? "জামাত বাকি"
                      : "ওয়াক্ত বাকি"
                    : countdownMode === "jamaat"
                      ? "Jamaat in"
                      : "Starts in"}
                </p>
                <div className="mt-1 font-display text-3xl font-bold tabular-nums text-white sm:text-4xl">
                  {lang === "bn" && countdown ? toBanglaDigits(countdown) : countdown}
                </div>
              </div>
            </div>
          ) : prayerTimes ? (
            <div className="rounded-2xl border border-brand-teal/30 bg-brand-teal/10 p-5 text-center sm:text-left">
              <p className="text-lg font-bold text-brand-teal">
                {lang === "bn"
                  ? "আজকের সব নামাজের ওয়াক্ত শেষ!"
                  : "All prayer times have passed for today!"}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {lang === "bn" ? "আগামীকালের ফজরের জন্য প্রস্তুত থাকুন" : "Rest well and prepare for tomorrow's Fajr"}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* 3-Card Unified KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        {/* Today's Completion with Radial Ring */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-brand-teal/25 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-teal">
              {lang === "bn" ? "আজকের সম্পূর্ণতা" : "Today's Progress"}
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {lang === "bn" ? toBanglaDigits(completionPercentage) : completionPercentage}%
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn"
                ? `${toBanglaDigits(completedTasksCount)}/${toBanglaDigits(CHECKLIST_TOTAL)} ইবাদত সম্পন্ন`
                : `${completedTasksCount} of ${CHECKLIST_TOTAL} tasks done`}
            </p>
          </div>
          <svg className="h-14 w-14 shrink-0 -rotate-90" viewBox="0 0 52 52">
            <circle
              cx="26"
              cy="26"
              r="22"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="4.5"
            />
            <circle
              cx="26"
              cy="26"
              r="22"
              fill="none"
              stroke="#66C3B1"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              className="transition-all duration-700"
            />
          </svg>
        </div>

        {/* Fasting Streak */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-brand-gold/25 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-gold">
              {t("dashboard.streak")}
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {lang === "bn" ? toBanglaDigits(fastingStreak) : fastingStreak} {t("dashboard.days")}
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn" ? "ধারাবাহিক রোজা" : "Consecutive fasting days"}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
            <FiTrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Monthly Consistency */}
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-sand">
              {t("dashboard.monthProgress")}
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {lang === "bn" ? toBanglaDigits(monthlyProgress) : monthlyProgress}%
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all duration-700"
                style={{ width: `${monthlyProgress}%` }}
              />
            </div>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-brand-sand">
            <FiAward className="h-5 w-5" />
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* Left Column: Today's Salah */}
        <section className="flex flex-col gap-4 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-5 shadow-xl backdrop-blur sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-white">
                {lang === "bn" ? "আজকের নামাজ" : "Today's Salah"}
              </h2>
              <p className="text-xs text-slate-400">
                {lang === "bn" ? "নামাজ আদায় করলে টিক দিন" : "Tap to mark prayers completed"}
              </p>
            </div>
            <span className="rounded-full border border-brand-teal/30 bg-brand-teal/15 px-3 py-1 text-xs font-bold text-brand-teal">
              {lang === "bn" ? `${toBanglaDigits(prayersDoneCount)}/৫` : `${prayersDoneCount}/5`}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {sortedPrayers.map((prayer) => {
              const isNext = isNextPrayer(prayer.name);
              const passed = isPrayerPassed(prayer.time);
              const done = Boolean(today?.prayers[prayer.name]);
              const Icon = prayerIcons[prayer.name];

              return (
                <button
                  key={prayer.name}
                  type="button"
                  onClick={() => togglePrayer(prayer.name)}
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                    done
                      ? "border-brand-teal/50 bg-brand-teal/10"
                      : isNext
                        ? "border-brand-gold/60 bg-brand-gold/10 shadow-[0_0_20px_rgba(252,211,77,0.12)]"
                        : passed
                          ? "border-white/5 bg-white/[0.02] opacity-65 hover:opacity-100"
                          : "border-white/10 bg-white/[0.03] hover:border-brand-gold/30 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {done ? (
                      <FiCheckCircle className="h-5 w-5 shrink-0 text-brand-teal" />
                    ) : (
                      <FiCircle
                        className={`h-5 w-5 shrink-0 ${isNext ? "text-brand-gold" : "text-slate-400"}`}
                      />
                    )}
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        done
                          ? "bg-brand-teal/15 text-brand-teal"
                          : isNext
                            ? "bg-brand-gold/20 text-brand-gold"
                            : "bg-white/5 text-slate-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-semibold ${
                            done ? "text-white" : isNext ? "text-brand-gold" : "text-white"
                          }`}
                        >
                          {prayer.label}
                        </span>
                        {isNext && (
                          <span className="rounded-full bg-brand-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-gold">
                            {lang === "bn" ? "পরবর্তী" : "Next"}
                          </span>
                        )}
                        {passed && !isNext && !done && (
                          <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            {lang === "bn" ? "শেষ" : "Passed"}
                          </span>
                        )}
                      </div>
                      {jamaatTimes[prayer.name] && (
                        <span className="block text-[11px] text-slate-400">
                          {lang === "bn" ? "জামাত" : "Jamaat"}{" "}
                          {formatTo12Hour(jamaatTimes[prayer.name]!, lang)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end">
                    {prayer.time && (
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          isNext ? "text-brand-gold" : "text-slate-200"
                        }`}
                      >
                        {formatTo12Hour(prayer.time, lang)}
                      </span>
                    )}
                    {isNext && countdown && (
                      <span className="mt-0.5 font-mono text-[11px] tabular-nums text-brand-sand/85">
                        {lang === "bn" ? toBanglaDigits(countdown) : countdown}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Column: Daily Ibadah Grid + Daily Hadith + Quick Links */}
        <div className="flex flex-col gap-6">
          {/* Daily Ibadah 2-Col Tile Grid */}
          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-5 shadow-xl backdrop-blur sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {lang === "bn" ? "দৈনিক ইবাদত" : "Daily Ibadah"}
              </h2>
              <span className="text-xs text-slate-400">
                {lang === "bn" ? "ট্যাপ করে আপডেট করুন" : "Tap to toggle"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {activities.map((activity) => {
                const active = Boolean(today?.[activity.key]);
                const Icon = activity.icon;
                return (
                  <button
                    key={activity.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleActivity(activity.key)}
                    className={`group flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      active
                        ? "border-brand-teal/60 bg-brand-teal/15 shadow-[0_0_16px_rgba(102,195,177,0.12)]"
                        : "border-white/10 bg-white/[0.03] hover:border-brand-gold/30 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                        active
                          ? "bg-brand-teal/20 text-brand-teal"
                          : "bg-white/5 text-slate-400 group-hover:text-brand-sand"
                      }`}
                    >
                      {active ? <FiCheckCircle className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <span
                      className={`text-xs font-semibold leading-snug sm:text-sm ${
                        active ? "text-white" : "text-slate-200"
                      }`}
                    >
                      {activity.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daily Hadith */}
          {hadith && (
            <section className="relative overflow-hidden rounded-3xl border border-brand-gold/20 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/85 to-brand-deep/95 p-6 shadow-xl backdrop-blur">
              <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-brand-gold/10 blur-2xl" />
              <div className="relative z-10 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold/85">
                  {lang === "bn" ? "আজকের হাদিস" : "Daily Hadith"}
                </p>
                <span className="font-arabic text-xs text-brand-sand/70">حديث شريف</span>
              </div>
              <p className="relative z-10 my-3 text-sm leading-relaxed text-slate-100 italic sm:text-base">
                &quot;{lang === "bn" ? hadith.bangla : hadith.english}&quot;
              </p>
              <p className="relative z-10 text-xs font-medium text-brand-sand/75">
                — {hadith.source} • {hadith.reference}
              </p>
            </section>
          )}

          {/* Quick Links */}
          <section className="rounded-3xl border border-white/10 bg-brand-deep/60 p-5 shadow-xl backdrop-blur">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              {lang === "bn" ? "দ্রুত অ্যাক্সেস" : "Quick Access"}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {quickLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-3 text-center transition hover:border-brand-gold/40 hover:bg-brand-gold/10"
                >
                  <link.icon className="h-5 w-5 text-brand-teal transition group-hover:scale-110 group-hover:text-brand-gold" />
                  <span className="w-full truncate text-[11px] font-medium text-slate-200 group-hover:text-white">
                    {link.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
