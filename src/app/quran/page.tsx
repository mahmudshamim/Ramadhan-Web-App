"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { getLocalDateKey, loadJSON, saveJSON } from "../../lib/storage";
import { fetchOfflineJSON } from "../../lib/offlineData";
import { useLang } from "../../lib/i18n";
import { fetchRandomHadith, type HadithData } from "../../lib/hadith-api";
import { FiPlay, FiPause, FiStar } from "react-icons/fi";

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

// Important surahs that should be featured
const IMPORTANT_SURAH_NUMBERS = [
  1,   // Al-Fatiha
  2,   // Al-Baqara
  3,   // Aal-Imran
  18,  // Al-Kahf
  32,  // As-Sajdah
  36,  // Ya-Sin
  44,  // Ad-Dukhan
  55,  // Ar-Rahman
  56,  // Al-Waqi'ah
  67,  // Al-Mulk
  73,  // Al-Muzzammil
  78,  // An-Naba
  87,  // Al-A'la
  93,  // Ad-Duha
  97,  // Al-Qadr
  112, // Al-Ikhlas
  113, // Al-Falaq
  114, // An-Nas
];

function getAudioUrl(surahNumber: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
}

export default function QuranPage() {
  const { t, lang } = useLang();
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loadingHadith, setLoadingHadith] = useState(false);
  const [hadith, setHadith] = useState<HadithData | null>(null);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [quranPlan, setQuranPlan] = useState<QuranPlan>(DEFAULT_QURAN_PLAN);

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
  const [currentAudio, setCurrentAudio] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Fetch Ayahs for "Ayah of the Day"
    fetchOfflineJSON<Ayah[]>("quran-ayahs-v1", "/data/ayahs.json")
      .then(setAyahs)
      .catch(() => setAyahs([]));

    // Fetch Full Surah List from API
    fetch("https://api.alquran.cloud/v1/surah")
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200 && data.data) {
          const formattedSurahs: Surah[] = data.data.map((s: any) => ({
            number: s.number,
            name: s.englishName,
            arabicName: s.name,
            englishNameTranslation: s.englishNameTranslation,
            verses: new Array(s.numberOfAyahs).fill(0).map((_, i) => ({ ayah: `${s.number}:${i + 1}`, text: "" }))
          }));
          setSurahs(formattedSurahs);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch surahs", err);
        fetchOfflineJSON<Surah[]>("quran-sample-surahs-v1", "/data/surah_sample.json")
          .then(setSurahs)
          .catch(() => setSurahs([]));
      });

    refreshHadith();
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
    const next = exists
      ? bookmarks.filter((id) => id !== ayahId)
      : [...bookmarks, ayahId];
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

  const updateTodayPages = (value: string) => {
    const pages = Math.max(0, Math.min(QURAN_TOTAL_PAGES, Math.floor(Number(value) || 0)));
    const pagesReadByDate = { ...quranPlan.pagesReadByDate };
    if (pages === 0) {
      delete pagesReadByDate[todayKey];
    } else {
      pagesReadByDate[todayKey] = pages;
    }

    const pagesReadBeforeToday = Object.entries(pagesReadByDate).reduce(
      (total, [date, count]) => date === todayKey ? total : total + (Number(count) || 0),
      0
    );
    const lastReadPage = pages > 0
      ? ((pagesReadBeforeToday + pages - 1) % QURAN_TOTAL_PAGES) + 1
      : quranPlan.lastReadPage;

    saveQuranPlan({ ...quranPlan, pagesReadByDate, lastReadPage });
  };

  const updateLastReadPage = (value: string) => {
    const page = Number(value);
    const lastReadPage = Number.isInteger(page) && page >= 1 && page <= QURAN_TOTAL_PAGES
      ? page
      : null;
    saveQuranPlan({ ...quranPlan, lastReadPage });
  };

  const toggleAudio = (surahNumber: number) => {
    setAudioError(null);
    if (currentAudio === surahNumber && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      // Full surah audio (Mishary Rashid Alafasy)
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

      audio.play().catch((e) => {
        console.error("Audio playback error", e);
        handleAudioFail();
      });

      audio.onended = () => {
        setIsPlaying(false);
        setCurrentAudio(null);
      };
    }
  };

  // Split surahs into important and all
  const importantSurahs = surahs.filter((s) => IMPORTANT_SURAH_NUMBERS.includes(s.number));

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-12 px-6 py-20 pb-32">
      <header className="flex flex-col gap-3 text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight text-white md:text-5xl">
          {t("quran.title")}
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-slate-400">
          {t("quran.subtitle")}
        </p>
        {audioError && (
          <div className="mx-auto mt-2 max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            {audioError}
          </div>
        )}
      </header>

      <section className="rounded-3xl border border-white/10 bg-white/5 p-6 md:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">{t("quran.khatam.title")}</h2>
            <p className="mt-1 text-sm text-slate-400">{t("quran.khatam.subtitle")}</p>
          </div>
          <div className="inline-flex w-fit rounded-xl border border-white/10 bg-black/20 p-1" role="group" aria-label={t("quran.khatam.target")}>
            {([1, 2] as const).map((target) => (
              <button
                key={target}
                type="button"
                aria-pressed={quranPlan.targetKhatams === target}
                onClick={() => saveQuranPlan({ ...quranPlan, targetKhatams: target })}
                className={`rounded-lg px-3 py-2 text-sm transition ${quranPlan.targetKhatams === target ? "bg-brand-gold text-brand-deep" : "text-slate-300 hover:bg-white/10"}`}
              >
                {target} {target === 1 ? t("quran.khatam.one") : t("quran.khatam.two")}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-4 text-sm">
            <span className="text-slate-300">{t("quran.khatam.progress")}</span>
            <span className="tabular-nums text-brand-sand">{totalProgress}%</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-label={t("quran.khatam.progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={totalProgress}
          >
            <div className="h-full rounded-full bg-brand-gold transition-[width]" style={{ width: `${totalProgress}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {totalPagesRead} / {targetPages} {t("quran.khatam.pages")}
          </p>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-400">{t("quran.khatam.dailyTarget")}</p>
            <p className="mt-1 text-lg font-semibold text-white">{dailyTarget} {t("quran.khatam.pages")}</p>
            <p className="mt-1 text-xs text-slate-400">
              {t("quran.khatam.dailyProgress")}: {Math.min(100, Math.round((todayPages / dailyTarget) * 100))}%
            </p>
          </div>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t("quran.khatam.pagesToday")}
            <input
              type="number"
              min={0}
              max={QURAN_TOTAL_PAGES}
              inputMode="numeric"
              value={todayPages || ""}
              onChange={(event) => updateTodayPages(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-brand-night px-3 py-2 text-base text-white"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            {t("quran.khatam.lastRead")}
            <input
              type="number"
              min={1}
              max={QURAN_TOTAL_PAGES}
              inputMode="numeric"
              placeholder="1-604"
              value={quranPlan.lastReadPage ?? ""}
              onChange={(event) => updateLastReadPage(event.target.value)}
              className="w-full rounded-lg border border-white/10 bg-brand-night px-3 py-2 text-base text-white placeholder:text-slate-600"
            />
          </label>
        </div>
      </section>

      {ayahOfDay ? (
        <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 p-8 shadow-2xl md:p-12">
          <div className="absolute inset-0 bg-[url('/patterns/noise.png')] opacity-20 mix-blend-overlay"></div>
          <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl"></div>
          <div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"></div>

          <div className="relative flex flex-col items-center text-center">
            <span className="mb-6 inline-flex items-center rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-teal-300 backdrop-blur-sm">
              {t("quran.ayah")}
            </span>

            <h2 className="font-arabic mb-6 max-w-3xl text-3xl leading-relaxed text-white md:text-5xl md:leading-relaxed">
              {ayahOfDay.arabic}
            </h2>

            <div className="flex flex-col gap-4">
              <p className="text-xl font-medium text-teal-100/90 md:text-2xl">
                {ayahOfDay.bangla}
              </p>
              <p className="text-lg text-teal-200/60 font-light">
                {ayahOfDay.english}
              </p>
            </div>

            <div className="mt-8 flex items-center gap-6">
              <div className="text-sm font-semibold tracking-wide text-teal-400">
                {ayahOfDay.surah} • {ayahOfDay.ayah}
              </div>
              <button
                onClick={() => toggleBookmark(ayahOfDay.ayah)}
                className={`group flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all ${bookmarks.includes(ayahOfDay.ayah)
                  ? "bg-teal-500 text-white shadow-lg shadow-teal-500/25"
                  : "bg-white/5 text-teal-300 hover:bg-white/10"
                  }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill={bookmarks.includes(ayahOfDay.ayah) ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
                </svg>
                {bookmarks.includes(ayahOfDay.ayah)
                  ? t("quran.bookmarked")
                  : t("quran.bookmark")}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-center text-slate-400">{t("quran.ayahUnavailable")}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 transition-colors hover:border-white/20 hover:bg-white/10">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100"></div>
          <div className="relative">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-medium text-emerald-300">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-5 w-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                </svg>
                {t("quran.hadith")}
              </h3>
              <button
                onClick={refreshHadith}
                disabled={loadingHadith}
                className="rounded-full bg-white/5 p-2 text-emerald-300 transition-all hover:bg-emerald-500/20 hover:text-emerald-200 disabled:opacity-50"
                title="Refresh Hadith"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`h-4 w-4 ${loadingHadith ? 'animate-spin' : ''}`}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
              </button>
            </div>

            {hadith ? (
              <div className={`mt-6 flex flex-col gap-4 transition-opacity duration-300 ${loadingHadith ? 'opacity-50' : 'opacity-100'}`}>
                <p className="text-xl leading-relaxed text-slate-100">
                  &quot;{lang === "bn" ? hadith.bangla : hadith.english}&quot;
                </p>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <span className="font-medium text-emerald-400">{hadith.source}</span>
                  <span>•</span>
                  <span>{hadith.reference}</span>
                </div>
              </div>
            ) : (
              <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/5">
                {loadingHadith ? (
                  <p className="text-slate-400 animate-pulse">Loading...</p>
                ) : (
                  <p className="text-slate-400">{t("quran.hadithUnavailable")}</p>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 transition-colors hover:border-white/20 hover:bg-white/10">
          <div className="absolute inset-0 bg-gradient-to-br from-teal-500/5 to-transparent opacity-0 transition-opacity group-hover:opacity-100"></div>
          <div className="relative flex h-full flex-col">
            <h3 className="flex items-center gap-2 text-lg font-medium text-teal-300">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
              </svg>
              {t("quran.bookmarks")}
            </h3>

            {bookmarks.length ? (
              <ul className="mt-6 flex flex-col gap-3">
                {bookmarks.map((item) => (
                  <li key={item} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-4 py-3 transition-colors hover:bg-white/10">
                    <span className="font-medium text-slate-200">{item}</span>
                    <button
                      onClick={() => toggleBookmark(item)}
                      className="text-slate-500 hover:text-red-400"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-6 flex flex-1 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/5 text-center p-6">
                <div className="space-y-2">
                  <p className="text-slate-400">{t("quran.noBookmarks")}</p>
                  <p className="text-xs text-slate-500">Tap the bookmark icon on any ayah to save it here.</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Important Surahs Section */}
      {importantSurahs.length > 0 && (
        <section>
          <div className="flex items-center gap-3 mb-6">
            <FiStar className="h-5 w-5 text-brand-gold" />
            <h3 className="text-xl font-semibold text-white">
              {lang === "bn" ? "গুরুত্বপূর্ণ সূরা সমূহ" : "Important Surahs"}
            </h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {importantSurahs.map((surah) => (
              <div
                key={`important-${surah.number}`}
                className={`group relative overflow-hidden rounded-2xl border p-5 transition-all hover:-translate-y-1 hover:shadow-xl ${currentAudio === surah.number && isPlaying
                  ? 'border-brand-gold/50 bg-brand-gold/10 shadow-brand-gold/10'
                  : 'border-brand-gold/20 bg-gradient-to-br from-brand-gold/5 to-white/5 hover:border-brand-gold/40 hover:bg-brand-gold/10'
                  }`}
              >
                {/* Surah number badge */}
                <div className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-brand-gold/15 text-xs font-bold text-brand-gold">
                  {surah.number}
                </div>

                <div className="flex items-center gap-4">
                  {/* Play button */}
                  <button
                    onClick={() => toggleAudio(surah.number)}
                    className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full transition-all ${currentAudio === surah.number && isPlaying
                      ? "bg-brand-gold text-brand-deep shadow-lg shadow-brand-gold/30"
                      : "bg-brand-gold/15 text-brand-gold hover:bg-brand-gold hover:text-brand-deep"
                      }`}
                  >
                    {currentAudio === surah.number && isPlaying ? (
                      <FiPause className="h-5 w-5" />
                    ) : (
                      <FiPlay className="h-5 w-5 ml-0.5" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <h4 className="text-base font-semibold text-white truncate">{surah.name}</h4>
                      <span className="font-amiri text-lg text-brand-gold/80 flex-shrink-0">{surah.arabicName}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{surah.englishNameTranslation}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{surah.verses.length} Ayahs</p>
                  </div>
                </div>

                {/* Playing indicator */}
                {currentAudio === surah.number && isPlaying && (
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex gap-0.5 items-end">
                      <div className="w-1 h-3 bg-brand-gold rounded-full animate-pulse" style={{ animationDelay: "0ms" }} />
                      <div className="w-1 h-4 bg-brand-gold rounded-full animate-pulse" style={{ animationDelay: "150ms" }} />
                      <div className="w-1 h-2 bg-brand-gold rounded-full animate-pulse" style={{ animationDelay: "300ms" }} />
                      <div className="w-1 h-5 bg-brand-gold rounded-full animate-pulse" style={{ animationDelay: "75ms" }} />
                    </div>
                    <span className="text-xs text-brand-gold/70">{lang === "bn" ? "প্লে হচ্ছে..." : "Playing..."}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

    </main>
  );
}
