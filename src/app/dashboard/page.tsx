"use client";

import { useEffect, useState, useMemo } from "react";
import { useLang } from "../../lib/i18n";
import { loadSettings } from "../../lib/settings";
import { applyPrayerAdjustment, fetchPrayerTimes, formatTo12Hour, toLocalDateTime, type PrayerTimes } from "../../lib/prayerTime";
import { fetchRandomHadith, type HadithData } from "../../lib/hadith-api";
import { getLocalDateKey, loadJSON, saveJSON } from "../../lib/storage";
import { FiCheckCircle, FiCircle, FiBook, FiCompass, FiCalendar, FiActivity, FiSunrise, FiMoon, FiSun } from "react-icons/fi";
import Link from "next/link";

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
  asr: FiSun,
  maghrib: FiMoon,
  isha: FiMoon,
};

function countCompletedTasks(entry: DailyTracker) {
  return Object.values(entry.prayers).filter(Boolean).length +
    [entry.quran, entry.dua, entry.roza, entry.taraweeh, entry.zikr, entry.sadaqah].filter(Boolean).length;
}

export default function DashboardPage() {
  const { t, lang } = useLang();
  const [today, setToday] = useState<DailyTracker | null>(null);
  const [trackerEntries, setTrackerEntries] = useState<DailyTracker[]>([]);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [jamaatTimes, setJamaatTimes] = useState<Partial<Record<PrayerName, string>>>({});
  const [hadith, setHadith] = useState<HadithData | null>(null);
  const [hijriDate, setHijriDate] = useState<string>("");
  const [now, setNow] = useState(() => new Date());

  // Live clock tick
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // Load today's tracker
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

    // Fetch prayer times
    const settings = loadSettings();
    setJamaatTimes((settings.jamaatTimes as Partial<Record<PrayerName, string>>) ?? {});
    const lat = settings.lat ?? 23.8103;
    const lon = settings.lon ?? 90.4125;
    fetchPrayerTimes(lat, lon, new Date(), settings.school)
      .then((data) => setPrayerTimes(applyPrayerAdjustment(data.timings, settings.prayerAdjustMin ?? 0)))
      .catch(() => setPrayerTimes(null));

    // Fetch hadith
    fetchRandomHadith()
      .then(setHadith)
      .catch(() => setHadith(null));

    // Fetch Hijri date
    const todayDate = new Date();
    const dd = String(todayDate.getDate()).padStart(2, '0');
    const mm = String(todayDate.getMonth() + 1).padStart(2, '0');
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

  const saveTracker = (entry: DailyTracker) => {
    const allData = loadJSON<DailyTracker[]>(TRACKER_KEY) ?? [];
    const filtered = allData.filter((item) => item.date !== entry.date);
    const result = [...filtered, entry].sort((a, b) => a.date.localeCompare(b.date));
    saveJSON(TRACKER_KEY, result);
    setTrackerEntries(result);
  };

  const completionPercentage = useMemo(() => {
    if (!today) return 0;
    return Math.round((countCompletedTasks(today) / CHECKLIST_TOTAL) * 100);
  }, [today]);

  const fastingStreak = useMemo(() => {
    const fastingDates = new Set(trackerEntries.filter((entry) => entry.roza).map((entry) => entry.date));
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

  // Determine next prayer and countdown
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

    // Find the next upcoming prayer (remaining > 0)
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

    // Sort prayers: next prayer first, then upcoming, then passed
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
    { href: "/quran", icon: FiBook, label: lang === "bn" ? "কুরআন" : "Quran" },
    { href: "/qibla", icon: FiCompass, label: lang === "bn" ? "কিবলা" : "Qibla" },
    { href: "/calendar", icon: FiCalendar, label: lang === "bn" ? "ক্যালেন্ডার" : "Calendar" },
    { href: "/tasbih", icon: FiActivity, label: lang === "bn" ? "তাসবিহ" : "Tasbih" }
  ];

  const activities = [
    { key: "roza", label: t("dashboard.roza") },
    { key: "quran", label: t("dashboard.quran") },
    { key: "dua", label: t("dashboard.dua") },
    { key: "taraweeh", label: t("dashboard.taraweeh") },
    { key: "zikr", label: t("dashboard.zikr") },
    { key: "sadaqah", label: t("dashboard.sadaqah") }
  ] as const;

  const isPrayerPassed = (time?: string) => {
    if (!time) return false;
    const dt = toLocalDateTime(new Date(), time);
    return now.getTime() > dt.getTime();
  };

  const isNextPrayer = (name: PrayerName) => nextPrayer?.name === name;

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-4 sm:px-6 py-12 sm:py-16">
      {/* Header */}
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl sm:text-4xl text-white">{t("dashboard.title")}</h1>
        <p className="text-slate-300">{t("dashboard.subtitle")}</p>
      </header>

      {/* Next Prayer Hero Card */}
      {nextPrayer && (
        <div className="relative overflow-hidden rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-brand-deep/90 via-brand-deep/70 to-emerald-900/30 p-6 sm:p-8 shadow-2xl">
          {/* Decorative */}
          <div className="absolute top-0 right-0 w-40 h-40 bg-brand-gold/5 rounded-full -translate-y-20 translate-x-20" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/5 rounded-full translate-y-16 -translate-x-16" />

          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {/* Prayer Icon */}
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gold/20 border border-brand-gold/30">
                {(() => {
                  const Icon = prayerIcons[nextPrayer.name];
                  return <Icon className="h-8 w-8 text-brand-gold" />;
                })()}
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-brand-sand/70 mb-1">
                  {lang === "bn" ? "পরবর্তী নামাজ" : "Next Prayer"}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl text-white">{nextPrayer.label}</h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  {lang === "bn" ? "ওয়াক্ত শুরু" : "Waqt starts at"} {formatTo12Hour(nextPrayer.time!, lang)}
                </p>
                {jamaatTimes[nextPrayer.name] ? (
                  <p className="text-sm text-brand-sand mt-1">
                    {lang === "bn" ? "জামাত" : "Jamaat"} {formatTo12Hour(jamaatTimes[nextPrayer.name]!, lang)}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Countdown */}
            <div className="flex flex-col items-center sm:items-end">
              <p className="text-xs uppercase tracking-[0.3em] text-brand-sand/70 mb-2">
                {lang === "bn"
                  ? countdownMode === "jamaat"
                    ? "জামাত বাকি"
                    : "ওয়াক্ত বাকি"
                  : countdownMode === "jamaat"
                    ? "Jamaat starts in"
                    : "Waqt starts in"}
              </p>
              <div className="flex items-center gap-1 font-display text-4xl sm:text-5xl text-white tabular-nums">
                {countdown?.split(":").map((part, i) => (
                  <span key={i} className="flex items-center">
                    <span className="inline-block min-w-[2ch] text-center">{part}</span>
                    {i < 2 && <span className="text-brand-gold/60 mx-0.5">:</span>}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* If all prayers passed */}
      {!nextPrayer && prayerTimes && (
        <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 sm:p-8 text-center">
          <p className="text-2xl font-bold text-emerald-400">
            {lang === "bn" ? "আজকের সব নামাজের ওয়াক্ত শেষ!" : "All prayer times have passed for today!"}
          </p>
          <p className="text-slate-400 mt-2">
            {lang === "bn" ? "আগামীকালের জন্য প্রস্তুত থাকুন" : "Be ready for tomorrow"}
          </p>
        </div>
      )}

      {/* Top Stats Row */}
      <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        {/* Hijri Date */}
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-6">
          <p className="text-xs uppercase tracking-wider text-emerald-400 mb-2">
            {lang === "bn" ? "হিজরি তারিখ" : "Hijri Date"}
          </p>
          <p className="text-2xl font-bold text-white">{hijriDate || "Loading..."}</p>
        </div>

        {/* Completion */}
        <div className="rounded-2xl border border-teal-500/20 bg-teal-500/10 p-6">
          <p className="text-xs uppercase tracking-wider text-teal-400 mb-2">
            {lang === "bn" ? "আজকের সম্পূর্ণতা" : "Today's Completion"}
          </p>
          <div className="flex items-end gap-2">
            <p className="text-2xl font-bold text-white">{completionPercentage}%</p>
            <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden mb-1.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-700"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Fasting streak */}
        <div className="rounded-2xl border border-brand-gold/20 bg-brand-gold/10 p-6">
          <p className="text-xs uppercase tracking-wider text-brand-gold mb-2">
            {t("dashboard.streak")}
          </p>
          <p className="text-2xl font-bold text-white">{fastingStreak} {t("dashboard.days")}</p>
        </div>

        {/* Monthly progress */}
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-6">
          <p className="text-xs uppercase tracking-wider text-emerald-400 mb-2">
            {t("dashboard.monthProgress")}
          </p>
          <p className="text-2xl font-bold text-white">{monthlyProgress}%</p>
        </div>

        {/* Current Time */}
        <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 p-6 sm:col-span-2 lg:col-span-1">
          <p className="text-xs uppercase tracking-wider text-blue-400 mb-2">
            {lang === "bn" ? "বর্তমান সময়" : "Current Time"}
          </p>
          <p className="text-2xl font-bold text-white tabular-nums">
            {now.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-US", { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Left Column */}
        <div className="flex flex-col gap-6">
          {/* Prayer Tracker - sorted by next waqt */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-xl font-semibold text-white mb-4">
              {lang === "bn" ? "আজকের নামাজ" : "Today's Salah"}
            </h2>
            <div className="flex flex-col gap-3">
              {sortedPrayers.map((prayer) => {
                const isNext = isNextPrayer(prayer.name);
                const passed = isPrayerPassed(prayer.time);
                const Icon = prayerIcons[prayer.name];

                return (
                  <button
                    key={prayer.name}
                    onClick={() => togglePrayer(prayer.name)}
                    className={`flex items-center justify-between rounded-xl border p-4 transition-all ${isNext
                        ? "border-brand-gold/50 bg-brand-gold/10 ring-1 ring-brand-gold/30 shadow-lg shadow-brand-gold/5"
                        : today?.prayers[prayer.name]
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : passed
                            ? "border-white/5 bg-white/[0.02] opacity-60"
                            : "border-white/10 bg-white/5 hover:border-white/20"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      {today?.prayers[prayer.name] ? (
                        <FiCheckCircle className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <FiCircle className={`h-5 w-5 ${isNext ? "text-brand-gold" : "text-slate-400"}`} />
                      )}
                      <Icon className={`h-4 w-4 ${isNext ? "text-brand-gold" : "text-slate-500"}`} />
                      <span className={`font-medium ${isNext ? "text-brand-gold" : "text-white"}`}>{prayer.label}</span>
                      {isNext && (
                        <span className="ml-2 rounded-full bg-brand-gold/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-gold">
                          {lang === "bn" ? "পরবর্তী" : "Next"}
                        </span>
                      )}
                      {passed && !isNext && !today?.prayers[prayer.name] && (
                        <span className="ml-2 rounded-full bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {lang === "bn" ? "শেষ" : "Passed"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {isNext && countdown && (
                        <span className="text-xs font-mono text-brand-gold/80 tabular-nums">
                          {countdown}
                        </span>
                      )}
                      <div className="text-right">
                        {prayer.time && (
                          <span className={`block text-sm ${isNext ? "text-brand-gold font-semibold" : "text-slate-400"}`}>
                            {formatTo12Hour(prayer.time, lang)}
                          </span>
                        )}
                        {jamaatTimes[prayer.name] ? (
                          <span className="block text-[11px] text-slate-500">
                            {lang === "bn" ? "জামাত" : "Jamaat"} {formatTo12Hour(jamaatTimes[prayer.name]!, lang)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Other Activities */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-xl font-semibold text-white mb-4">
              {lang === "bn" ? "অন্যান্য ইবাদত" : "Other Activities"}
            </h2>
            <div className="flex flex-col gap-3">
              {activities.map((activity) => (
                <button
                  key={activity.key}
                  type="button"
                  aria-pressed={Boolean(today?.[activity.key])}
                  onClick={() => toggleActivity(activity.key)}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all ${today?.[activity.key]
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-white/10 bg-white/5 hover:border-white/20"
                    }`}
                >
                  {today?.[activity.key] ? (
                    <FiCheckCircle className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <FiCircle className="h-5 w-5 text-slate-400" />
                  )}
                  <span className="font-medium text-white">{activity.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          {/* Quick Links */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-xl font-semibold text-white mb-4">
              {lang === "bn" ? "দ্রুত লিঙ্ক" : "Quick Links"}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {quickLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-4 transition-all hover:border-teal-500/30 hover:bg-teal-500/10"
                >
                  <link.icon className="h-6 w-6 text-teal-400" />
                  <span className="text-sm font-medium text-white">{link.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Daily Hadith */}
          {hadith && (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-xl font-semibold text-white mb-4">
                {lang === "bn" ? "আজকের হাদিস" : "Daily Hadith"}
              </h2>
              <p className="text-slate-200 leading-relaxed mb-3">
                &quot;{lang === "bn" ? hadith.bangla : hadith.english}&quot;
              </p>
              <p className="text-xs text-slate-400">
                {hadith.source} • {hadith.reference}
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
