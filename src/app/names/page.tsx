"use client";

import { useEffect, useMemo, useState } from "react";
import { FiBookmark, FiCheck, FiCopy, FiSearch, FiStar } from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { fetchOfflineJSON } from "../../lib/offlineData";
import { loadJSON, saveJSON } from "../../lib/storage";
import { toBanglaDigits } from "../../lib/i18n-utils";

type NameOfAllah = {
  id: number;
  arabic: string;
  transliteration: string;
  en_meaning: string;
  bn_meaning: string;
};

const SAVED_NAMES_KEY = "rramadhan_saved_names_v1";

export default function NamesPage() {
  const { lang } = useLang();
  const [names, setNames] = useState<NameOfAllah[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "saved">("all");
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    setSavedIds(loadJSON<number[]>(SAVED_NAMES_KEY) ?? []);
    fetchOfflineJSON<NameOfAllah[]>("asma-ul-husna-v1", "/data/names.json")
      .then((data) => {
        setNames(data);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const nameOfDay = useMemo(() => {
    if (!names.length) return null;
    const index = new Date().getDate() % names.length;
    return names[index];
  }, [names]);

  const filteredNames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return names.filter((name) => {
      if (filter === "saved" && !savedIds.includes(name.id)) return false;
      if (!q) return true;
      return (
        name.transliteration.toLowerCase().includes(q) ||
        name.en_meaning.toLowerCase().includes(q) ||
        name.bn_meaning.includes(search.trim()) ||
        String(name.id) === q
      );
    });
  }, [names, search, filter, savedIds]);

  const toggleSave = (id: number) => {
    const next = savedIds.includes(id)
      ? savedIds.filter((item) => item !== id)
      : [...savedIds, id];
    setSavedIds(next);
    saveJSON(SAVED_NAMES_KEY, next);
  };

  const copyName = async (name: NameOfAllah) => {
    const meaning = lang === "bn" ? name.bn_meaning : name.en_meaning;
    const text = `${name.arabic} — ${name.transliteration} (${meaning})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(name.id);
      setTimeout(() => setCopiedId((curr) => (curr === name.id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="font-arabic text-2xl text-brand-sand/85 sm:text-3xl">
          أَسْمَاءُ اللَّهِ الْحُسْنَى
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {lang === "bn" ? "আসমাউল হুসনা" : "Asma Ul Husna"}
        </h1>
        <p className="max-w-xl text-sm text-slate-300 sm:text-base">
          {lang === "bn"
            ? "আল্লাহ তাআলার ৯৯টি গুণবাচক নাম, আরবি উচ্চারণ ও অর্থ।"
            : "Reflect on the 99 Beautiful Names of Allah and their meanings."}
        </p>
      </header>

      {/* Featured Name of the Day */}
      {nameOfDay && (
        <section className="relative overflow-hidden rounded-[2rem] border border-brand-gold/30 bg-gradient-to-br from-brand-emerald/65 via-brand-deep/90 to-brand-deep p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-brand-gold/10 blur-3xl" />
          <div className="relative z-10 flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-brand-gold">
                <FiStar className="h-3 w-3" />
                {lang === "bn" ? "আজকের নির্বাচিত নাম" : "Name of the Day"}
              </span>
              <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                {nameOfDay.transliteration}
              </h2>
              <p className="mt-1 text-sm text-brand-teal sm:text-base">
                {lang === "bn" ? nameOfDay.bn_meaning : nameOfDay.en_meaning}
              </p>
            </div>

            <div className="flex flex-col items-center gap-3 sm:items-end">
              <p className="font-arabic text-5xl leading-normal text-brand-sand drop-shadow-[0_0_18px_rgba(227,193,122,0.25)] sm:text-6xl">
                {nameOfDay.arabic}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyName(nameOfDay)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-white"
                >
                  {copiedId === nameOfDay.id ? (
                    <FiCheck className="h-3.5 w-3.5 text-brand-teal" />
                  ) : (
                    <FiCopy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copiedId === nameOfDay.id
                      ? lang === "bn"
                        ? "কপি হয়েছে"
                        : "Copied"
                      : lang === "bn"
                        ? "কপি"
                        : "Copy"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSave(nameOfDay.id)}
                  aria-label="Save Name of the Day"
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                    savedIds.includes(nameOfDay.id)
                      ? "border-brand-gold bg-brand-gold text-brand-deep"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-brand-gold"
                  }`}
                >
                  <FiBookmark
                    className={`h-3.5 w-3.5 ${savedIds.includes(nameOfDay.id) ? "fill-current" : ""}`}
                  />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Bar */}
      <section className="flex flex-col gap-3 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder={
              lang === "bn"
                ? "নাম, অর্থ বা নম্বর দিয়ে খুঁজুন (যেমন: Rahman, 2)..."
                : "Search by name, meaning, or number (e.g. Rahman, 2)..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
          />
        </div>

        <div className="inline-flex w-fit rounded-xl border border-white/10 bg-brand-deep/85 p-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              filter === "all"
                ? "bg-brand-gold text-brand-deep shadow-sm"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {lang === "bn" ? `সব (${toBanglaDigits(names.length)})` : `All (${names.length})`}
          </button>
          <button
            type="button"
            onClick={() => setFilter("saved")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              filter === "saved"
                ? "bg-brand-gold text-brand-deep shadow-sm"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {lang === "bn"
              ? `সংরক্ষিত (${toBanglaDigits(savedIds.length)})`
              : `Saved (${savedIds.length})`}
          </button>
        </div>
      </section>

      {/* Names Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl bg-white/5" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredNames.map((name) => {
            const isSaved = savedIds.includes(name.id);
            const isCopied = copiedId === name.id;

            return (
              <article
                key={name.id}
                className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-brand-gold/15 bg-brand-deep/65 p-5 text-center shadow-lg backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-gold/45 hover:bg-brand-emerald/35 hover:shadow-2xl"
              >
                {/* Top Row: #ID + Quick Actions */}
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-brand-gold/25 bg-brand-gold/10 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-brand-sand">
                    #{lang === "bn" ? toBanglaDigits(name.id) : name.id}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyName(name)}
                      aria-label={`Copy ${name.transliteration}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-400 transition hover:border-brand-gold/40 hover:text-white"
                    >
                      {isCopied ? (
                        <FiCheck className="h-3.5 w-3.5 text-brand-teal" />
                      ) : (
                        <FiCopy className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSave(name.id)}
                      aria-label={isSaved ? `Unsave ${name.transliteration}` : `Save ${name.transliteration}`}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                        isSaved
                          ? "border-brand-gold bg-brand-gold text-brand-deep"
                          : "border-white/10 bg-white/5 text-slate-400 hover:border-brand-gold/40 hover:text-brand-gold"
                      }`}
                    >
                      <FiBookmark className={`h-3 w-3 ${isSaved ? "fill-current" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Arabic Calligraphy */}
                <h3 className="font-arabic py-1 text-4xl leading-normal text-white transition-transform duration-300 group-hover:scale-105">
                  {name.arabic}
                </h3>

                {/* Transliteration & Meaning */}
                <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
                  <p className="text-sm font-semibold text-brand-gold">{name.transliteration}</p>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {lang === "bn" ? name.bn_meaning : name.en_meaning}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loading && filteredNames.length === 0 && (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/50 p-10 text-center text-slate-400">
          <p className="text-sm">
            {filter === "saved"
              ? lang === "bn"
                ? "এখনো কোনো নাম সংরক্ষণ করা হয়নি।"
                : "No saved names yet. Tap the bookmark icon on any name to save it."
              : lang === "bn"
                ? "কোনো নাম পাওয়া যায়নি।"
                : "No names found matching your search."}
          </p>
        </div>
      )}
    </main>
  );
}
