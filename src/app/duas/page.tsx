"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiBookmark,
  FiCheck,
  FiCopy,
  FiHeart,
  FiMoon,
  FiSearch,
  FiStar,
  FiSunrise,
  FiSunset
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { fetchOfflineJSON } from "../../lib/offlineData";
import { loadJSON, saveJSON } from "../../lib/storage";

type LocalizedString = {
  en: string;
  bn: string;
};

type Dua = {
  id?: string;
  category?: "fasting" | "ramadan" | "daily";
  title: LocalizedString;
  arabic: string;
  transliteration: LocalizedString;
  translation: LocalizedString;
  reference?: LocalizedString;
};

type DuaData = {
  seheri: Dua;
  iftar: Dua;
};

const DUA_FAVORITES_KEY = "rramadhan_dua_favorites_v1";

const EXTRA_DUAS: Dua[] = [
  {
    id: "laylatul-qadr",
    category: "ramadan",
    title: { en: "Laylatul Qadr Dua", bn: "লাইলাতুল কদরের দোয়া" },
    arabic: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",
    transliteration: {
      en: "Allahumma innaka 'afuwwun tuhibbul 'afwa fa'fu 'anni",
      bn: "আল্লাহুম্মা ইন্নাকা আফুউন তুহিব্বুল আফওয়া ফা’ফু আন্নি"
    },
    translation: {
      en: "O Allah, You are Pardoning and love to pardon, so pardon me.",
      bn: "হে আল্লাহ! নিশ্চয়ই আপনি ক্ষমাশীল, ক্ষমা করতে ভালোবাসেন; অতএব আমাকে ক্ষমা করে দিন।"
    },
    reference: { en: "Jami` at-Tirmidhi 3513", bn: "তিরমিযী ৩৫১৩" }
  },
  {
    id: "rabbighfirli",
    category: "ramadan",
    title: { en: "Dua for Forgiveness & Mercy", bn: "ক্ষমা ও রহমতের দোয়া" },
    arabic: "رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ",
    transliteration: {
      en: "Rabbana zalamna anfusana wa illam taghfir lana wa tarhamna lanakunanna minal khasirin",
      bn: "রাব্বানা জলামনা আনফুসানা ওয়া ইল্লাম তাগফির লানা ওয়া তারহামনা লানাকুনান্না মিনাল খাসিরিন"
    },
    translation: {
      en: "Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will surely be among the losers.",
      bn: "হে আমাদের রব! আমরা নিজেদের উপর জুলুম করেছি। যদি আপনি আমাদের ক্ষমা না করেন এবং দয়া না করেন, তবে অবশ্যই আমরা ক্ষতিগ্রস্তদের অন্তর্ভুক্ত হব।"
    },
    reference: { en: "Surah Al-A'raf 7:23", bn: "সূরা আল-আরাফ ৭:২৩" }
  },
  {
    id: "parents-dua",
    category: "daily",
    title: { en: "Dua for Parents", bn: "পিতা-মাতার জন্য দোয়া" },
    arabic: "رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا",
    transliteration: {
      en: "Rabbir hamhuma kama rabbayani saghira",
      bn: "রাব্বির হামহুমা কামা রাব্বাইয়ানি সাগিরা"
    },
    translation: {
      en: "My Lord, have mercy upon them as they brought me up when I was small.",
      bn: "হে আমার রব! তাদের উভয়ের প্রতি দয়া করুন, যেভাবে শৈশবে তারা আমাকে লালন-পালন করেছেন।"
    },
    reference: { en: "Surah Al-Isra 17:24", bn: "সূরা বনী ইসরাঈল ১৭:২৪" }
  },
  {
    id: "knowledge-dua",
    category: "daily",
    title: { en: "Dua for Beneficial Knowledge", bn: "উপকারী জ্ঞান ও রিজিকের দোয়া" },
    arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا",
    transliteration: {
      en: "Allahumma inni as'aluka 'ilman nafi'an, wa rizqan tayyiban, wa 'amalan mutaqabbalan",
      bn: "আল্লাহুম্মা ইন্নি আসআলুকা ইলমান নাফিআ, ওয়া রিজকান তাইয়্যেবা, ওয়া আমালান মুতাকাব্বালা"
    },
    translation: {
      en: "O Allah, I ask You for beneficial knowledge, goodly provision, and acceptable deeds.",
      bn: "হে আল্লাহ! আমি আপনার কাছে উপকারী জ্ঞান, পবিত্র রিজিক এবং কবুলযোগ্য আমল প্রার্থনা করছি।"
    },
    reference: { en: "Sunan Ibn Majah 925", bn: "ইবনে মাজাহ ৯২৫" }
  },
  {
    id: "hasbunallah",
    category: "daily",
    title: { en: "Dua for Peace & Reliance on Allah", bn: "আল্লাহর উপর ভরসা ও প্রশান্তির দোয়া" },
    arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
    transliteration: {
      en: "Hasbunallahu wa ni'mal wakil",
      bn: "হাসবুনাল্লাহু ওয়া নি’মাল ওয়াকিল"
    },
    translation: {
      en: "Sufficient for us is Allah, and He is the best Disposer of affairs.",
      bn: "আমাদের জন্য আল্লাহই যথেষ্ট, আর তিনিই উত্তম কর্মবিধায়ক।"
    },
    reference: { en: "Surah Aal-Imran 3:173", bn: "সূরা আলে ইমরান ৩:১৭৩" }
  }
];

export default function DuasPage() {
  const { lang, t } = useLang();
  const [data, setData] = useState<DuaData | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "fasting" | "ramadan" | "daily" | "saved">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setFavorites(loadJSON<string[]>(DUA_FAVORITES_KEY) ?? []);
    fetchOfflineJSON<DuaData>("duas-sehri-iftar-v1", "/data/duas.json")
      .then(setData)
      .catch(() => setData(null));
  }, []);

  const allDuas: Dua[] = useMemo(() => {
    const fastingDuas: Dua[] = data
      ? [
          { ...data.seheri, id: "sehri-niyyat", category: "fasting" },
          { ...data.iftar, id: "iftar-dua", category: "fasting" }
        ]
      : [];
    return [...fastingDuas, ...EXTRA_DUAS];
  }, [data]);

  const filteredDuas = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDuas.filter((dua) => {
      const id = dua.id ?? dua.title.en;
      if (filter === "saved" && !favorites.includes(id)) return false;
      if (filter !== "all" && filter !== "saved" && dua.category !== filter) return false;
      if (!q) return true;
      return (
        dua.title[lang].toLowerCase().includes(q) ||
        dua.title.en.toLowerCase().includes(q) ||
        dua.translation[lang].toLowerCase().includes(q) ||
        dua.transliteration[lang].toLowerCase().includes(q)
      );
    });
  }, [allDuas, filter, favorites, query, lang]);

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    saveJSON(DUA_FAVORITES_KEY, next);
  };

  const copyDua = async (dua: Dua, id: string) => {
    const text = `${dua.title[lang]}\n\n${dua.arabic}\n\n${dua.transliteration[lang]}\n\n${dua.translation[lang]}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const categories = [
    { key: "all" as const, label: lang === "bn" ? "সব দোয়া" : "All Duas" },
    { key: "fasting" as const, label: lang === "bn" ? "সেহরি ও ইফতার" : "Sehri & Iftar" },
    { key: "ramadan" as const, label: lang === "bn" ? "রমাদান" : "Ramadan" },
    { key: "daily" as const, label: lang === "bn" ? "দৈনিক" : "Daily" },
    { key: "saved" as const, label: lang === "bn" ? `সংরক্ষিত (${favorites.length})` : `Saved (${favorites.length})` }
  ];

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col items-center gap-3 text-center">
        <p className="font-arabic text-xl text-brand-sand/85 sm:text-2xl">
          رَبَّنَا تَقَبَّلْ مِنَّا ۖ إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          {t("duas.title")}
        </h1>
        <p className="max-w-xl text-sm text-slate-300 sm:text-base">{t("duas.subtitle")}</p>
      </header>

      {/* Search & Category Filter Bar */}
      <section className="flex flex-col gap-3 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-5">
        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "bn"
                ? "দোয়ার নাম বা অর্থ দিয়ে খুঁজুন..."
                : "Search duas by title or meaning..."
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = filter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setFilter(cat.key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Duas List */}
      {filteredDuas.length > 0 ? (
        <div className="grid gap-5">
          {filteredDuas.map((dua, idx) => {
            const id = dua.id ?? `dua-${idx}`;
            const isSaved = favorites.includes(id);
            const isCopied = copiedId === id;
            const isSehri = id === "sehri-niyyat";
            const isIftar = id === "iftar-dua";
            const BadgeIcon = isSehri
              ? FiSunrise
              : isIftar
                ? FiSunset
                : dua.category === "ramadan"
                  ? FiStar
                  : FiHeart;

            return (
              <article
                key={id}
                className={`relative overflow-hidden rounded-3xl border p-6 shadow-xl backdrop-blur transition-all sm:p-8 ${
                  isSehri || isIftar
                    ? "border-brand-gold/30 bg-gradient-to-br from-brand-emerald/55 via-brand-deep/85 to-brand-deep/95"
                    : "border-brand-gold/15 bg-brand-deep/65 hover:border-brand-gold/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
                      <BadgeIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
                        {dua.title[lang]}
                      </h2>
                      {dua.reference && (
                        <p className="text-[11px] font-medium text-brand-sand/75">
                          {dua.reference[lang]}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyDua(dua, id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        isCopied
                          ? "border-brand-teal/50 bg-brand-teal/15 text-brand-teal"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                      }`}
                    >
                      {isCopied ? <FiCheck className="h-3.5 w-3.5" /> : <FiCopy className="h-3.5 w-3.5" />}
                      <span>{isCopied ? (lang === "bn" ? "কপি হয়েছে" : "Copied") : lang === "bn" ? "কপি" : "Copy"}</span>
                    </button>

                    <button
                      type="button"
                      aria-label={isSaved ? "Remove from saved duas" : "Save dua"}
                      onClick={() => toggleFavorite(id)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                        isSaved
                          ? "border-brand-gold bg-brand-gold text-brand-deep"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-brand-gold"
                      }`}
                    >
                      <FiBookmark className={`h-3.5 w-3.5 ${isSaved ? "fill-current" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Arabic Calligraphy */}
                <p
                  dir="rtl"
                  className="mt-6 rounded-2xl border border-white/10 bg-brand-deep/70 px-5 py-5 text-right font-arabic text-2xl leading-[2] text-white sm:text-3xl sm:leading-[2]"
                >
                  {dua.arabic}
                </p>

                {/* Transliteration & Translation */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-sand/80">
                      {lang === "bn" ? "উচ্চারণ" : "Transliteration"}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-200 italic">
                      {dua.transliteration[lang]}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-teal">
                      {lang === "bn" ? "অর্থ" : "Translation"}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                      {dua.translation[lang]}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/50 p-10 text-center">
          <FiMoon className="mx-auto h-8 w-8 text-brand-sand/60" />
          <p className="mt-3 text-sm text-slate-300">
            {filter === "saved"
              ? lang === "bn"
                ? "এখনো কোনো দোয়া সংরক্ষণ করা হয়নি।"
                : "No saved duas yet. Tap the bookmark icon on any dua to save it."
              : t("duas.unavailable")}
          </p>
        </div>
      )}
    </main>
  );
}
