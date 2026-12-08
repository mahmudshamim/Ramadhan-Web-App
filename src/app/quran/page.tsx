"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import {
  FiBookOpen,
  FiBookmark,
  FiPause,
  FiPlay,
  FiRefreshCw,
  FiSearch,
  FiStar,
  FiVolume2,
  FiX
} from "react-icons/fi";
import { getLocalDateKey, loadJSON, saveJSON } from "../../lib/storage";
import { fetchOfflineJSON, loadOfflineJSON, saveOfflineJSON } from "../../lib/offlineData";
import { useLang } from "../../lib/i18n";
import { fetchRandomHadith, type HadithData } from "../../lib/hadith-api";
import { toBanglaDigits } from "../../lib/i18n-utils";

type Ayah = {
  surah: string;
  ayah: string;
  arabic: string;
  bangla: string;
  english: string;
};

type Surah = {
  number: number;
  name: string;
  arabicName?: string;
  englishNameTranslation?: string;
  verses: { ayah: string; text: string }[];
};

const BOOKMARK_KEY = "rramadhan_ayah_bookmarks";
const QURAN_PLAN_KEY = "rramadhan_quran_khatam_v1";
const QURAN_TOTAL_PAGES = 604;

type QuranPlan = {
  targetKhatams: 1 | 2;
  pagesReadByDate: Record<string, number>;
  lastReadPage: number | null;
};

const DEFAULT_QURAN_PLAN: QuranPlan = {
  targetKhatams: 1,
  pagesReadByDate: {},
  lastReadPage: null
};

const IMPORTANT_SURAH_NUMBERS = [
  1, 2, 3, 18, 32, 36, 44, 55, 56, 67, 73, 78, 87, 93, 97, 112, 113, 114
];

const INITIAL_FEATURED_SURAHS: Surah[] = [
  { number: 1, name: "Al-Faatiha", arabicName: "سُورَةُ ٱلْفَاتِحَةِ", englishNameTranslation: "The Opening", verses: new Array(7).fill({ ayah: "", text: "" }) },
  { number: 2, name: "Al-Baqara", arabicName: "سُورَةُ البَقَرَةِ", englishNameTranslation: "The Cow", verses: new Array(286).fill({ ayah: "", text: "" }) },
  { number: 3, name: "Aal-i-Imraan", arabicName: "سُورَةُ آلِ عِمۡرَانَ", englishNameTranslation: "The Family of Imraan", verses: new Array(200).fill({ ayah: "", text: "" }) },
  { number: 18, name: "Al-Kahf", arabicName: "سُورَةُ الكَهۡفِ", englishNameTranslation: "The Cave", verses: new Array(110).fill({ ayah: "", text: "" }) },
  { number: 32, name: "As-Sajda", arabicName: "سُورَةُ السَّجۡدَةِ", englishNameTranslation: "The Prostration", verses: new Array(30).fill({ ayah: "", text: "" }) },
  { number: 36, name: "Yaseen", arabicName: "سُورَةُ يسٓ", englishNameTranslation: "Yaseen", verses: new Array(83).fill({ ayah: "", text: "" }) },
  { number: 44, name: "Ad-Dukhaan", arabicName: "سُورَةُ الدُّخَانِ", englishNameTranslation: "The Smoke", verses: new Array(59).fill({ ayah: "", text: "" }) },
  { number: 55, name: "Ar-Rahmaan", arabicName: "سُورَةُ الرَّحۡمَٰن", englishNameTranslation: "The Beneficent", verses: new Array(78).fill({ ayah: "", text: "" }) },
  { number: 56, name: "Al-Waaqia", arabicName: "سُورَةُ الوَاقِعَةِ", englishNameTranslation: "The Inevitable", verses: new Array(96).fill({ ayah: "", text: "" }) },
  { number: 67, name: "Al-Mulk", arabicName: "سُورَةُ المُلۡكِ", englishNameTranslation: "The Sovereignty", verses: new Array(30).fill({ ayah: "", text: "" }) },
  { number: 73, name: "Al-Muzzammil", arabicName: "سُورَةُ المُزَّمِّلِ", englishNameTranslation: "The Enshrouded One", verses: new Array(20).fill({ ayah: "", text: "" }) },
  { number: 78, name: "An-Naba", arabicName: "سُورَةُ النَّبَإِ", englishNameTranslation: "The Announcement", verses: new Array(40).fill({ ayah: "", text: "" }) },
  { number: 87, name: "Al-A'laa", arabicName: "سُورَةُ الأَعۡلَىٰ", englishNameTranslation: "The Most High", verses: new Array(19).fill({ ayah: "", text: "" }) },
  { number: 93, name: "Ad-Dhuhaa", arabicName: "سُورَةُ الضُّحَىٰ", englishNameTranslation: "The Morning Hours", verses: new Array(11).fill({ ayah: "", text: "" }) },
  { number: 97, name: "Al-Qadr", arabicName: "سُورَةُ القَدۡرِ", englishNameTranslation: "The Power", verses: new Array(5).fill({ ayah: "", text: "" }) },
  { number: 112, name: "Al-Ikhlaas", arabicName: "سُورَةُ الإِخۡلَاصِ", englishNameTranslation: "Sincerity", verses: new Array(4).fill({ ayah: "", text: "" }) },
  { number: 113, name: "Al-Falaq", arabicName: "سُورَةُ الفَلَقِ", englishNameTranslation: "The Dawn", verses: new Array(5).fill({ ayah: "", text: "" }) },
  { number: 114, name: "An-Naas", arabicName: "سُورَةُ النَّاسِ", englishNameTranslation: "Mankind", verses: new Array(6).fill({ ayah: "", text: "" }) }
];

function getAudioUrl(surahNumber: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
}

export default function QuranPage() {
  const { t, lang } = useLang();
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loadingHadith, setLoadingHadith] = useState(false);
  const [hadith, setHadith] = useState<HadithData | null>(null);
  const [surahs, setSurahs] = useState<Surah[]>(INITIAL_FEATURED_SURAHS);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [quranPlan, setQuranPlan] = useState<QuranPlan>(DEFAULT_QURAN_PLAN);

  const [surahTab, setSurahTab] = useState<"featured" | "all">("featured");
  const [surahQuery, setSurahQuery] = useState("");

  const [currentAudio, setCurrentAudio] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setBookmarks(loadJSON<string[]>(BOOKMARK_KEY) ?? []);
    const savedPlan = loadJSON<Partial<QuranPlan>>(QURAN_PLAN_KEY);
    if (savedPlan) {
      setQuranPlan({
        targetKhatams: savedPlan.targetKhatams === 2 ? 2 : 1,
        pagesReadByDate: savedPlan.pagesReadByDate ?? {},
        lastReadPage: savedPlan.lastReadPage ?? null
      });
    }
  }, []);

  useEffect(() => {
    fetchOfflineJSON<Ayah[]>("quran-ayahs-v1", "/data/ayahs.json")
      .then(setAyahs)
      .catch(() => setAyahs([]));

    loadOfflineJSON<Surah[]>("quran-all-surahs-v1").then((cached) => {
      if (cached && cached.length > 0) {
        setSurahs(cached);
      }
    });

    fetch("https://api.alquran.cloud/v1/surah")
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200 && data.data) {
          const formattedSurahs: Surah[] = data.data.map(
            (s: {
              number: number;
              englishName: string;
              name: string;
              englishNameTranslation: string;
              numberOfAyahs: number;
            }) => ({
              number: s.number,
              name: s.englishName,
              arabicName: s.name,
              englishNameTranslation: s.englishNameTranslation,
              verses: new Array(s.numberOfAyahs)
                .fill(0)
                .map((_, i) => ({ ayah: `${s.number}:${i + 1}`, text: "" }))
            })
          );
          setSurahs(formattedSurahs);
          void saveOfflineJSON("quran-all-surahs-v1", formattedSurahs);
        }
      })
      .catch(() => {
        // Keep INITIAL_FEATURED_SURAHS or cached 114 surahs usable offline
      });

    refreshHadith();
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const refreshHadith = () => {
    setLoadingHadith(true);
    fetchRandomHadith()
      .then(setHadith)
      .finally(() => setLoadingHadith(false));
  };

  const ayahOfDay = useMemo(() => {
    if (!ayahs.length) return null;
    const index = new Date().getDate() % ayahs.length;
    return ayahs[index];
  }, [ayahs]);

  const toggleBookmark = (ayahId: string) => {
    const exists = bookmarks.includes(ayahId);
    const next = exists ? bookmarks.filter((id) => id !== ayahId) : [...bookmarks, ayahId];
    setBookmarks(next);
    saveJSON(BOOKMARK_KEY, next);
  };

  const saveQuranPlan = (next: QuranPlan) => {
    setQuranPlan(next);
    saveJSON(QURAN_PLAN_KEY, next);
  };

  const todayKey = getLocalDateKey();
  const todayPages = quranPlan.pagesReadByDate[todayKey] ?? 0;
  const totalPagesRead = Object.values(quranPlan.pagesReadByDate).reduce(
    (total, pages) => total + Math.max(0, Number(pages) || 0),
    0
  );
  const targetPages = QURAN_TOTAL_PAGES * quranPlan.targetKhatams;
  const dailyTarget = Math.ceil(targetPages / 30);
  const totalProgress = Math.min(100, Math.round((totalPagesRead / targetPages) * 100));
  const dailyProgress = Math.min(100, Math.round((todayPages / dailyTarget) * 100));

  const updateTodayPages = (value: string | number) => {
    const pages = Math.max(0, Math.min(QURAN_TOTAL_PAGES, Math.floor(Number(value) || 0)));
    const pagesReadByDate = { ...quranPlan.pagesReadByDate };
    if (pages === 0) {
      delete pagesReadByDate[todayKey];
    } else {
      pagesReadByDate[todayKey] = pages;
    }

    const pagesReadBeforeToday = Object.entries(pagesReadByDate).reduce(
      (total, [date, count]) => (date === todayKey ? total : total + (Number(count) || 0)),
      0
    );
    const lastReadPage =
      pages > 0
        ? ((pagesReadBeforeToday + pages - 1) % QURAN_TOTAL_PAGES) + 1
        : quranPlan.lastReadPage;

    saveQuranPlan({ ...quranPlan, pagesReadByDate, lastReadPage });
  };

  const updateLastReadPage = (value: string) => {
    const page = Number(value);
    const lastReadPage =
      Number.isInteger(page) && page >= 1 && page <= QURAN_TOTAL_PAGES ? page : null;
    saveQuranPlan({ ...quranPlan, lastReadPage });
  };

  const stopAudio = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
    setCurrentAudio(null);
  };

  const toggleAudio = (surahNumber: number) => {
    setAudioError(null);
    if (currentAudio === surahNumber && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else if (currentAudio === surahNumber && !isPlaying && audioRef.current) {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setCurrentAudio(null);
        });
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audioUrl = getAudioUrl(surahNumber);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      setCurrentAudio(surahNumber);
      setIsPlaying(true);

      const handleAudioFail = () => {
        setIsPlaying(false);
        setCurrentAudio(null);
        setAudioError(
          lang === "bn"
            ? "অফলাইনে অডিও চালু করা যায়নি। ইন্টারনেট সংযোগ চেক করুন।"
            : "Audio unavailable offline. Connect to the internet to stream recitation."
        );
      };

      audio.onerror = handleAudioFail;
      audio.play().catch(() => handleAudioFail());
      audio.onended = () => {
        setIsPlaying(false);
        setCurrentAudio(null);
      };
    }
  };

  const displayedSurahs = useMemo(() => {
    const query = surahQuery.trim().toLowerCase();
    const base =
      query.length > 0 || surahTab === "all"
        ? surahs
        : surahs.filter((s) => IMPORTANT_SURAH_NUMBERS.includes(s.number));

    if (!query) return base;

    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        (s.englishNameTranslation ?? "").toLowerCase().includes(query) ||
        String(s.number) === query
    );
  }, [surahs, surahTab, surahQuery]);

  const activeSurah = useMemo(
    () => (currentAudio ? surahs.find((s) => s.number === currentAudio) ?? null : null),
    [currentAudio, surahs]
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 pb-32 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="font-arabic text-xl text-brand-sand/85 sm:text-2xl">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {t("quran.title")}
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">{t("quran.subtitle")}</p>
        {audioError && (
          <div className="mt-1 max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            {audioError}
          </div>
        )}
      </header>

      {/* Ayah of the Day Spotlight */}
      {ayahOfDay ? (
        <section className="relative overflow-hidden rounded-[2rem] border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/70 via-brand-deep/90 to-brand-deep p-6 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-gold/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-brand-teal/10 blur-3xl" />

          <div className="relative z-10 flex flex-col items-center text-center">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.25em] text-brand-sand">
              {t("quran.ayah")}
            </span>

            <h2 className="font-arabic mb-6 max-w-3xl text-3xl leading-[1.8] text-white sm:text-4xl lg:text-5xl lg:leading-[1.7]">
              {ayahOfDay.arabic}
            </h2>

            <div className="flex max-w-2xl flex-col gap-2.5">
              <p className="text-lg font-medium text-brand-teal/95 sm:text-xl">
                {ayahOfDay.bangla}
              </p>
              <p className="text-sm font-light text-slate-300 sm:text-base">{ayahOfDay.english}</p>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <span className="rounded-full border border-white/10 bg-brand-deep/70 px-4 py-2 text-xs font-semibold text-brand-sand">
                {ayahOfDay.surah} • {ayahOfDay.ayah}
              </span>
              <button
                type="button"
                onClick={() => toggleBookmark(ayahOfDay.ayah)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold uppercase tracking-[0.16em] transition-all ${
                  bookmarks.includes(ayahOfDay.ayah)
                    ? "bg-brand-teal text-brand-deep shadow-lg shadow-brand-teal/25"
                    : "border border-brand-gold/30 bg-brand-gold/10 text-brand-sand hover:bg-brand-gold/20"
                }`}
              >
                <FiBookmark
                  className={`h-3.5 w-3.5 ${bookmarks.includes(ayahOfDay.ayah) ? "fill-current" : ""}`}
                />
                {bookmarks.includes(ayahOfDay.ayah) ? t("quran.bookmarked") : t("quran.bookmark")}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-center text-sm text-slate-400">{t("quran.ayahUnavailable")}</p>
      )}

      {/* Quran Khatam Planner */}
      <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-5 shadow-xl backdrop-blur sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white sm:text-xl">{t("quran.khatam.title")}</h2>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">{t("quran.khatam.subtitle")}</p>
          </div>
          <div
            className="inline-flex w-fit rounded-xl border border-white/10 bg-brand-deep/85 p-1"
            role="group"
            aria-label={t("quran.khatam.target")}
          >
            {([1, 2] as const).map((target) => (
              <button
                key={target}
                type="button"
                aria-pressed={quranPlan.targetKhatams === target}
                onClick={() => saveQuranPlan({ ...quranPlan, targetKhatams: target })}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  quranPlan.targetKhatams === target
                    ? "bg-brand-gold text-brand-deep shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {lang === "bn" ? toBanglaDigits(target) : target}{" "}
                {target === 1 ? t("quran.khatam.one") : t("quran.khatam.two")}
              </button>
            ))}
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="mb-2 flex items-center justify-between gap-4 text-xs sm:text-sm">
            <span className="font-medium text-slate-300">{t("quran.khatam.progress")}</span>
            <span className="font-bold tabular-nums text-brand-gold">
              {lang === "bn" ? toBanglaDigits(totalProgress) : totalProgress}%
            </span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-label={t("quran.khatam.progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={totalProgress}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-[width] duration-500"
              style={{ width: `${totalProgress}%` }}
            />
          </div>
          <p className="mt-2 text-xs tabular-nums text-slate-400">
            {lang === "bn" ? toBanglaDigits(totalPagesRead) : totalPagesRead} /{" "}
            {lang === "bn" ? toBanglaDigits(targetPages) : targetPages} {t("quran.khatam.pages")}
          </p>
        </div>

        {/* 3 Planner Controls */}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {/* Daily Target */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-xs font-medium text-slate-400">{t("quran.khatam.dailyTarget")}</p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {lang === "bn" ? toBanglaDigits(dailyTarget) : dailyTarget} {t("quran.khatam.pages")}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-brand-teal transition-all"
                  style={{ width: `${dailyProgress}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-brand-teal">
                {lang === "bn" ? toBanglaDigits(dailyProgress) : dailyProgress}%
              </span>
            </div>
          </div>

          {/* Pages Read Today + Quick Add */}
          <div className="flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="quran-pages-today" className="text-xs font-medium text-slate-300">
                {t("quran.khatam.pagesToday")}
              </label>
              <div className="flex gap-1">
                {[5, 10, 20].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => updateTodayPages(todayPages + inc)}
                    className="rounded-md border border-brand-gold/25 bg-brand-gold/10 px-2 py-0.5 text-[10px] font-bold text-brand-sand transition hover:bg-brand-gold hover:text-brand-deep"
                  >
                    +{inc}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="quran-pages-today"
              type="number"
              min={0}
              max={QURAN_TOTAL_PAGES}
              inputMode="numeric"
              placeholder="0"
              value={todayPages || ""}
              onChange={(event) => updateTodayPages(event.target.value)}
              className="h-10 w-full rounded-xl border border-white/10 bg-brand-deep/85 px-3.5 text-sm font-semibold tabular-nums text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
          </div>

          {/* Last Read Page */}
          <div className="flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <label htmlFor="quran-last-read" className="text-xs font-medium text-slate-300">
              {t("quran.khatam.lastRead")}
            </label>
            <input
              id="quran-last-read"
              type="number"
              min={1}
              max={QURAN_TOTAL_PAGES}
              inputMode="numeric"
              placeholder="1–604"
              value={quranPlan.lastReadPage ?? ""}
              onChange={(event) => updateLastReadPage(event.target.value)}
              className="h-10 w-full rounded-xl border border-white/10 bg-brand-deep/85 px-3.5 text-sm font-semibold tabular-nums text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Hadith of the Day + Bookmarks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-3xl border border-brand-gold/20 bg-gradient-to-br from-brand-emerald/40 via-brand-deep/85 to-brand-deep/95 p-6 shadow-xl backdrop-blur sm:p-7">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] text-brand-teal">
                <FiBookOpen className="h-4 w-4" />
                {t("quran.hadith")}
              </h3>
              <button
                type="button"
                onClick={refreshHadith}
                disabled={loadingHadith}
                aria-label="Refresh Hadith"
                className="rounded-full border border-white/10 bg-white/5 p-2 text-brand-sand transition hover:border-brand-gold/40 hover:bg-brand-gold/15 disabled:opacity-50"
              >
                <FiRefreshCw className={`h-4 w-4 ${loadingHadith ? "animate-spin" : ""}`} />
              </button>
            </div>

            {hadith ? (
              <div
                className={`mt-5 flex flex-col gap-3 transition-opacity duration-300 ${
                  loadingHadith ? "opacity-50" : "opacity-100"
                }`}
              >
                <p className="max-h-52 overflow-y-auto pr-2 text-base leading-relaxed text-slate-100 italic sm:text-lg">
                  &quot;{lang === "bn" ? hadith.bangla : hadith.english}&quot;
                </p>
                <p className="text-xs font-medium text-brand-sand/80">
                  — {hadith.source} • {hadith.reference}
                </p>
              </div>
            ) : (
              <div className="mt-5 flex h-32 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02]">
                <p className="text-sm text-slate-400">
                  {loadingHadith ? "Loading..." : t("quran.hadithUnavailable")}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col rounded-3xl border border-white/10 bg-brand-deep/65 p-6 shadow-xl backdrop-blur sm:p-7">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] text-brand-sand">
              <FiBookmark className="h-4 w-4 text-brand-gold" />
              {t("quran.bookmarks")}
            </h3>
            <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
              {lang === "bn" ? toBanglaDigits(bookmarks.length) : bookmarks.length}
            </span>
          </div>

          {bookmarks.length > 0 ? (
            <ul className="mt-5 flex flex-col gap-2.5">
              {bookmarks.map((item) => (
                <li
                  key={item}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 transition hover:border-brand-gold/30"
                >
                  <span className="text-sm font-medium text-slate-100">{item}</span>
                  <button
                    type="button"
                    aria-label={`Remove bookmark ${item}`}
                    onClick={() => toggleBookmark(item)}
                    className="rounded-full p-1 text-slate-400 transition hover:bg-red-500/15 hover:text-red-400"
                  >
                    <FiX className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 flex flex-1 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
              <div className="space-y-1.5">
                <p className="text-sm text-slate-300">{t("quran.noBookmarks")}</p>
                <p className="text-xs text-slate-500">
                  {lang === "bn"
                    ? "যেকোনো আয়াতের বুকমার্ক বাটনে ট্যাপ করলে এখানে সেভ হবে।"
                    : "Tap the bookmark icon on any ayah to save it here."}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Surahs & Audio Recitation (Featured + All 114 Searchable) */}
      {surahs.length > 0 && (
        <section className="flex flex-col gap-5 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-5 shadow-xl backdrop-blur sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">
                <FiStar className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-white">
                  {lang === "bn" ? "সূরা ও তিলাওয়াত" : "Surahs & Recitation"}
                </h3>
                <p className="text-xs text-slate-400">
                  {lang === "bn"
                    ? "মিশারি রশিদ আল-আফাসির কণ্ঠে তিলাওয়াত শুনুন"
                    : "Listen to Mishary Rashid Alafasy recitation"}
                </p>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="inline-flex w-fit rounded-xl border border-white/10 bg-brand-deep/85 p-1">
              <button
                type="button"
                onClick={() => setSurahTab("featured")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  surahTab === "featured" && !surahQuery
                    ? "bg-brand-gold text-brand-deep shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {lang === "bn" ? "গুরুত্বপূর্ণ" : "Featured"}
              </button>
              <button
                type="button"
                onClick={() => setSurahTab("all")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  surahTab === "all" || surahQuery
                    ? "bg-brand-gold text-brand-deep shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {lang === "bn" ? `সব সূরা (${toBanglaDigits(surahs.length)})` : `All (${surahs.length})`}
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={surahQuery}
              onChange={(e) => setSurahQuery(e.target.value)}
              placeholder={
                lang === "bn"
                  ? "সূরার নাম বা নম্বর দিয়ে খুঁজুন (যেমন: Yasin, 36)..."
                  : "Search surah by name or number (e.g. Yasin, Mulk, 36)..."
              }
              className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/80 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
          </div>

          {displayedSurahs.length > 0 ? (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {displayedSurahs.map((surah) => {
                const active = currentAudio === surah.number;
                const playingThis = active && isPlaying;

                return (
                  <div
                    key={surah.number}
                    className={`group relative flex items-center gap-3.5 rounded-2xl border p-4 transition-all ${
                      playingThis
                        ? "border-brand-gold/60 bg-brand-gold/15 shadow-[0_0_24px_rgba(252,211,77,0.14)]"
                        : "border-white/10 bg-white/[0.03] hover:border-brand-gold/35 hover:bg-white/[0.06]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAudio(surah.number)}
                      aria-label={playingThis ? `Pause ${surah.name}` : `Play ${surah.name}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all ${
                        playingThis
                          ? "bg-brand-gold text-brand-deep shadow-lg shadow-brand-gold/25"
                          : "border border-brand-gold/30 bg-brand-gold/10 text-brand-gold group-hover:bg-brand-gold group-hover:text-brand-deep"
                      }`}
                    >
                      {playingThis ? (
                        <FiPause className="h-4 w-4" />
                      ) : (
                        <FiPlay className="ml-0.5 h-4 w-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="truncate text-sm font-semibold text-white">
                          <span className="mr-1.5 text-xs text-brand-sand/70">
                            {surah.number}.
                          </span>
                          {surah.name}
                        </h4>
                        <span className="font-arabic shrink-0 text-base text-brand-gold/85">
                          {surah.arabicName}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {surah.englishNameTranslation} • {surah.verses.length}{" "}
                        {lang === "bn" ? "আয়াত" : "Ayahs"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">
              {lang === "bn" ? "কোনো সূরা পাওয়া যায়নি।" : "No surahs matched your search."}
            </p>
          )}
        </section>
      )}

      {/* Sticky Mini Audio Player */}
      {activeSurah && (
        <div className="fixed bottom-20 left-4 right-4 z-[80] mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-brand-gold/40 bg-brand-deep/95 px-4 py-3 shadow-2xl backdrop-blur-xl lg:bottom-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold">
              <FiVolume2 className={`h-5 w-5 ${isPlaying ? "animate-pulse" : ""}`} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {activeSurah.number}. {activeSurah.name}{" "}
                <span className="font-arabic ml-1 text-brand-gold">{activeSurah.arabicName}</span>
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {isPlaying
                  ? lang === "bn"
                    ? "তিলাওয়াত চলছে..."
                    : "Playing • Mishary Alafasy"
                  : lang === "bn"
                    ? "বিরতি"
                    : "Paused"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => toggleAudio(activeSurah.number)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gold text-brand-deep transition hover:scale-105"
              aria-label={isPlaying ? "Pause recitation" : "Resume recitation"}
            >
              {isPlaying ? <FiPause className="h-4 w-4" /> : <FiPlay className="ml-0.5 h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={stopAudio}
              className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close player"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
