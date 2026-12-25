"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FiBookOpen,
  FiCalendar,
  FiCheck,
  FiChevronDown,
  FiClock,
  FiCloud,
  FiCode,
  FiCompass,
  FiCopy,
  FiDownload,
  FiDroplet,
  FiExternalLink,
  FiGift,
  FiHeart,
  FiHelpCircle,
  FiMapPin,
  FiMoon,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiSmartphone,
  FiStar,
  FiSun,
  FiSunrise,
  FiSunset,
  FiVolume2,
  FiVolumeX,
  FiX
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { trackEvent } from "../../lib/analytics";
import { SITE_URL } from "../../lib/site";
import { loadSettings, saveSettings } from "../../lib/settings";
import { fetchOfflineJSON } from "../../lib/offlineData";
import { loadJSON } from "../../lib/storage";
import { getDateKey, loadWater, updateToday } from "../../lib/water";
import {
  BANGLADESH_64_DISTRICTS,
  findDistrictByName,
  findNearestDistrict,
  searchDistricts,
  type CityOption
} from "../../lib/cities";
import { formatTo12Hour, toLocalDateTime } from "../../lib/prayerTime";
import { toBanglaDigits } from "../../lib/i18n-utils";
import WatchFacesWidget from "../../components/WatchFacesWidget";
import {
  buildScriptableCode,
  computeQiblaAngle,
  SCRIPTABLE_WIDGET_NAMES,
  type ScriptableWidgetType
} from "../../lib/scriptableWidgets";

type WidgetType = ScriptableWidgetType;

type CategoryFilter = "all" | "prayer" | "worship" | "lifestyle";

type NameItem = {
  id: number;
  arabic: string;
  transliteration: string;
  en_meaning: string;
  bn_meaning: string;
};

type DuaItem = {
  title: { en: string; bn: string };
  arabic: string;
  transliteration: { en: string; bn: string };
  translation: { en: string; bn: string };
};

type NearbyIftarSpot = {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lon: number;
  iftarMenu?: string;
  distributionTime?: string;
};

type WidgetApiResponse = {
  district: {
    name: string;
    bnName: string;
    division: string;
  };
  date: {
    gregorian: string;
    weekday: string;
    ramadanDay: number | null;
    isRamadan2027: boolean;
  };
  timings: {
    sehriEnd: string;
    fajr: string;
    dhuhr?: string;
    asr?: string;
    iftar: string;
    isha?: string;
  };
  nextEvent: {
    type: "sehri" | "iftar";
    label: string;
    labelBn: string;
    targetTime24: string;
  };
  dailyName: NameItem | null;
  dailyDua: DuaItem | null;
  source: string;
};

const WIDGET_DUAS: DuaItem[] = [
  {
    title: { en: "Iftar Dua", bn: "ইফতারের দোয়া" },
    arabic: "اللَّهُمَّ إِنِّي لَكَ صُمْتُ وَعَلَى رِزْقِكَ أَفْطَرْتُ",
    transliteration: {
      en: "Allahumma inni laka sumtu wa 'ala rizqika aftartu",
      bn: "আল্লাহুম্মা ইন্নি লাকা সুমতু ওয়া ‘আলা রিজকিকা আফতারতু"
    },
    translation: {
      en: "O Allah! I fasted for You and I break my fast with Your sustenance.",
      bn: "হে আল্লাহ! আমি তোমারই সন্তুষ্টির জন্য রোজা রেখেছি এবং তোমারই দেওয়া রিজিক দিয়ে ইফতার করছি।"
    }
  },
  {
    title: { en: "Sehri Niyyat", bn: "রোজার নিয়ত" },
    arabic: "نَوَيْتُ أَنْ أَصُومَ غَدًا مِنْ شَهْرِ رَمَضَانَ",
    transliteration: {
      en: "Nawaitu an asuma ghadam min shahri Ramadan",
      bn: "নাওয়াইতু আন আসুমা গাদাম মিন শাহরি রামাদান"
    },
    translation: {
      en: "I intend to fast tomorrow in the blessed month of Ramadan.",
      bn: "আমি পবিত্র রমযান মাসের আগামীকালের রোজা রাখার নিয়ত করলাম।"
    }
  },
  {
    title: { en: "Laylatul Qadr Dua", bn: "লাইলাতুল কদরের দোয়া" },
    arabic: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",
    transliteration: {
      en: "Allahumma innaka 'afuwwun tuhibbul-'afwa fa'fu 'anni",
      bn: "আল্লাহুম্মা ইন্নাকা আফুউন তুহিব্বুল আফওয়া ফা’ফু আন্নি"
    },
    translation: {
      en: "O Allah, You are Pardoning and love to pardon, so pardon me.",
      bn: "হে আল্লাহ! নিশ্চয়ই আপনি ক্ষমাশীল, ক্ষমা করতে ভালোবাসেন; অতএব আমাকে ক্ষমা করে দিন।"
    }
  }
];

const WIDGET_OPTIONS: Array<[ScriptableWidgetType, string]> = [
  ["ramadan", "Sehri & Iftar Countdown"],
  ["prayers", "Today at a Glance (5 Prayers)"],
  ["watch", "Live Clock + Next Event"],
  ["dua", "Daily Dua"],
  ["names", "99 Names (Asmaul Husna)"],
  ["tasbih", "Pocket Tasbih"],
  ["iftar", "Free Iftar Hub"],
  ["journey", "30-Day Ramadan Journey"],
  ["qibla", "Qibla Compass"],
  ["health", "Hydration & Health"],
  ["quiz", "Daily Islamic Quiz"]
];

const TASBIH_DHIKRS = [
  { label: "SubhanAllah", arabic: "سُبْحَانَ اللَّهِ" },
  { label: "Alhamdulillah", arabic: "الْحَمْدُ لِلَّهِ" },
  { label: "Allahu Akbar", arabic: "اللَّهُ أَكْبَرُ" },
  { label: "Astaghfirullah", arabic: "أَسْتَغْفِرُ اللَّهَ" }
];

const WIDGET_QUIZZES = [
  {
    qEn: "Which Surah is known as the heart of the Quran?",
    qBn: "কোন সূরাকে কুরআনের হৃদয় (কলব) বলা হয়?",
    optionsEn: ["Surah Fatiha", "Surah Yasin", "Surah Rahman"],
    optionsBn: ["সূরা ফাতিহা", "সূরা ইয়াসিন", "সূরা রহমান"],
    answerIdx: 1
  },
  {
    qEn: "In which Islamic month was the Holy Quran first revealed?",
    qBn: "পবিত্র কুরআন কোন হিজরী মাসে প্রথম নাজিল হয়?",
    optionsEn: ["Sha'ban", "Ramadan", "Muharram"],
    optionsBn: ["শাবান", "রমযান", "মুহাররম"],
    answerIdx: 1
  },
  {
    qEn: "How many Surahs are there in the Holy Quran?",
    qBn: "পবিত্র কুরআনে মোট কয়টি সূরা রয়েছে?",
    optionsEn: ["114", "110", "120"],
    optionsBn: ["১১৪টি", "১১০টি", "১২০টি"],
    answerIdx: 0
  },
  {
    qEn: "What is the meal before Fajr in Ramadan called?",
    qBn: "রমযানে ফজরের আগে খাওয়া খাবারকে কী বলা হয়?",
    optionsEn: ["Iftar", "Suhoor / Sehri", "Walima"],
    optionsBn: ["ইফতার", "সাহরী", "ওয়ালিমা"],
    answerIdx: 1
  }
];

function WidgetHubContent() {
  const { lang } = useLang();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [district, setDistrict] = useState<CityOption>(BANGLADESH_64_DISTRICTS[0]);
  const [districtMenuOpen, setDistrictMenuOpen] = useState(false);
  const [districtSearch, setDistrictSearch] = useState("");
  const districtPickerRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<WidgetApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [countdown, setCountdown] = useState("00:00:00");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAdvancedTools, setShowAdvancedTools] = useState(false);
  const [scriptWidgetType, setScriptWidgetType] = useState<WidgetType>("ramadan");
  // Which phone the setup guide + calendar/widget links target (auto-detected, user can switch)
  const [phone, setPhone] = useState<"ios" | "android">("android");

  useEffect(() => {
    if (/iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent)) setPhone("ios");
  }, []);

  // Tasbih state
  const [tasbihCount, setTasbihCount] = useState(0);
  const [dhikrIdx, setDhikrIdx] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Dua & Names state
  const [duaIdx, setDuaIdx] = useState(0);
  const [allNames, setAllNames] = useState<NameItem[]>([]);
  const [nameIdx, setNameIdx] = useState(0);

  // Iftar spots state
  const [iftarSpots, setIftarSpots] = useState<NearbyIftarSpot[]>([]);
  const [iftarLoading, setIftarLoading] = useState(false);

  // Journey state
  const [journeyStats, setJourneyStats] = useState({ fasted: 0, qaza: 0, eidDaysLeft: 0 });

  // Hydration state
  const [waterGlasses, setWaterGlasses] = useState(0);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const loadWidgetData = useCallback(async (targetDistrict: CityOption) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/widget/today?district=${encodeURIComponent(targetDistrict.name)}`
      );
      if (res.ok) {
        const json = (await res.json()) as WidgetApiResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadIftarSpots = useCallback(async (targetDistrict: CityOption) => {
    setIftarLoading(true);
    try {
      const res = await fetch(
        `/api/nearby/places?lat=${targetDistrict.lat}&lon=${targetDistrict.lon}&radiusKm=30`
      );
      if (res.ok) {
        const json = (await res.json()) as { places?: Array<NearbyIftarSpot & { category?: string }> };
        const filtered = (json.places ?? [])
          .filter((p) => p.category === "free_iftar" || p.category === "free_sehri")
          .slice(0, 3);
        setIftarSpots(filtered);
      }
    } catch {
      // Ignore offline errors
    } finally {
      setIftarLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!districtMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (districtPickerRef.current && !districtPickerRef.current.contains(e.target as Node)) {
        setDistrictMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDistrictMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [districtMenuOpen]);

  useEffect(() => {
    const settings = loadSettings();
    const resolved =
      findDistrictByName(settings.city) ??
      (settings.lat !== undefined && settings.lon !== undefined
        ? findNearestDistrict(settings.lat, settings.lon)
        : BANGLADESH_64_DISTRICTS[0]);
    setDistrict(resolved);
    void loadWidgetData(resolved);
    void loadIftarSpots(resolved);

    const savedTasbih = localStorage.getItem("tasbih_count");
    if (savedTasbih) {
      const parsed = parseInt(savedTasbih, 10);
      if (!Number.isNaN(parsed)) setTasbihCount(parsed);
    }

    // Same store as the Health page, so both stay in sync
    const todayWater = loadWater().find((entry) => entry.date === getDateKey());
    if (todayWater) setWaterGlasses(todayWater.glasses);

    fetchOfflineJSON<NameItem[]>("asma-ul-husna-v1", "/data/names.json")
      .then((list) => {
        if (list?.length) {
          setAllNames(list);
          setNameIdx(new Date().getDate() % list.length);
        }
      })
      .catch(() => {});

    // Shape written by the Journey page: per-day status plus manual qaza counters
    const journey = loadJSON<{
      days?: Record<string, string>;
      extraQaza?: number;
      completedQaza?: number;
    }>("rramadhan_30day_journey_v1");
    const dayStatuses = Object.values(journey?.days ?? {});
    const fasted = dayStatuses.filter((v) => v === "fasted").length;
    const missed = dayStatuses.filter((v) => v === "missed").length;
    const qaza = Math.max(0, missed + (journey?.extraQaza ?? 0) - (journey?.completedQaza ?? 0));
    const eidTarget = new Date("2027-03-11T00:00:00+06:00").getTime();
    const eidDaysLeft = Math.max(0, Math.ceil((eidTarget - Date.now()) / (1000 * 60 * 60 * 24)));
    setJourneyStats({ fasted, qaza, eidDaysLeft });
  }, [loadWidgetData, loadIftarSpots]);

  useEffect(() => {
    if (!data) return;

    const tick = () => {
      const now = new Date();
      const sehriDt = toLocalDateTime(now, data.timings.sehriEnd);
      const iftarDt = toLocalDateTime(now, data.timings.iftar);

      let target = iftarDt;
      if (now < sehriDt) {
        target = sehriDt;
      } else if (now >= iftarDt) {
        target = new Date(sehriDt.getTime() + 24 * 60 * 60 * 1000);
      }

      const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setCountdown(`${h}:${m}:${s}`);
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [data]);

  const triggerAddToHome = async () => {
    trackEvent("widget_add_to_home_clicked", { district: district.name });
    const cached = (
      window as unknown as {
        __rramadhanInstallPrompt?: {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
        };
      }
    ).__rramadhanInstallPrompt;
    if (cached) {
      await cached.prompt();
      await cached.userChoice;
    } else {
      window.dispatchEvent(new Event("rramadhan:open-install"));
    }
  };

  const playTasbihClick = () => {
    if (!soundOn || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.025);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch {
      // Ignore audio block
    }
  };

  const handleTasbihTap = () => {
    const next = tasbihCount + 1;
    setTasbihCount(next);
    localStorage.setItem("tasbih_count", String(next));
    playTasbihClick();
    if (soundOn && navigator.vibrate) navigator.vibrate(20);
  };

  const updateWater = (delta: number) => {
    const next = Math.max(0, Math.min(12, waterGlasses + delta));
    setWaterGlasses(next);
    updateToday(next);
  };

  const originUrl = useMemo(() => {
    return typeof window !== "undefined" ? window.location.origin : SITE_URL;
  }, []);

  const districtSlug = useMemo(
    () => encodeURIComponent(district.name.toLowerCase().replace(/\s+/g, "-")),
    [district.name]
  );

  const webcalUrl = useMemo(() => {
    const host =
      typeof window !== "undefined" ? window.location.host : new URL(SITE_URL).host;
    return `webcal://${host}/api/cal/${districtSlug}`;
  }, [districtSlug]);

  const apiUrl = useMemo(() => {
    return `${originUrl}/api/widget/today?district=${encodeURIComponent(district.name)}`;
  }, [originUrl, district.name]);

  // Android has no webcal:// handler, so hand the feed to Google Calendar instead
  const calendarHref =
    phone === "android"
      ? `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcalUrl)}`
      : webcalUrl;

  const scriptableFileUrl = (type: WidgetType) =>
    `/api/widget/scriptable/${type}?district=${encodeURIComponent(district.name)}`;

  const getScriptableCode = (type: WidgetType) => buildScriptableCode(type, originUrl, district);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  // Per-card shortcut: iPhone only, downloads the ready-made Scriptable widget file
  const renderIosCodeBtn = (type: WidgetType) => {
    if (phone !== "ios") return null;
    return (
      <a
        href={scriptableFileUrl(type)}
        download={`${SCRIPTABLE_WIDGET_NAMES[type]}.scriptable`}
        onClick={() => trackEvent("widget_scriptable_downloaded", { type, district: district.name })}
        title={lang === "bn" ? "iPhone উইজেট ফাইল ডাউনলোড" : "Download iPhone widget file"}
        className="inline-flex h-7 items-center gap-1 rounded-full border border-brand-teal/35 bg-brand-teal/10 px-2 text-[10px] font-bold text-brand-teal transition hover:bg-brand-teal/25"
      >
        <FiDownload className="h-3 w-3" />
        <span>iOS</span>
      </a>
    );
  };

  const activeDua = WIDGET_DUAS[duaIdx % WIDGET_DUAS.length];
  const activeName = allNames[nameIdx] ?? data?.dailyName;
  const qiblaAngle = computeQiblaAngle(district.lat, district.lon);
  const currentQuiz = WIDGET_QUIZZES[quizIdx % WIDGET_QUIZZES.length];

  const widgetCategories: Record<WidgetType, CategoryFilter> = {
    prayers: "prayer",
    ramadan: "prayer",
    qibla: "prayer",
    iftar: "prayer",
    tasbih: "worship",
    dua: "worship",
    names: "worship",
    journey: "lifestyle",
    health: "lifestyle",
    quiz: "lifestyle",
    watch: "lifestyle"
  };

  const showWidget = (t: WidgetType) => {
    if (category === "all") return true;
    return widgetCategories[t] === category;
  };

  const cardShellClass =
    "card-3d relative flex flex-col justify-between rounded-[2rem] border border-brand-gold/25 bg-gradient-to-br from-[#0B2B2B] via-[#071B1B] to-[#051313] p-5 shadow-2xl";

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-10 pb-28 sm:px-6 sm:py-12">
      {/* Header */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/85 to-brand-deep p-5 shadow-2xl sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/35 bg-brand-gold/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-gold sm:text-[11px]">
              <FiSmartphone className="h-3.5 w-3.5" />
              {lang === "bn" ? "১১-ইন-১ পকেট উইজেট স্টুডিও" : "11-in-1 Pocket Widget Studio"}
            </span>
            <h1 className="mt-2.5 font-display text-2xl font-bold text-white sm:text-4xl">
              {lang === "bn" ? "ফোন উইজেট কালেকশন" : "Phone Widgets"}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {lang === "bn"
                ? "রমযানের সব দরকারি ফিচার মিনি-উইজেট আকারে এক জায়গায়। নিচের ৩ ধাপের গাইড দেখে ফোনের হোম স্ক্রিনে সেহরি-ইফতার উইজেট বসান।"
                : "Every essential Ramadan tool in one place. Follow the 3-step guide below to put Sehri & Iftar on your phone's Home Screen."}
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => void triggerAddToHome()}
              className="btn-gold inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition active:scale-95 sm:py-2"
            >
              <FiSmartphone className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === "bn" ? "অ্যাপ ইনস্টল" : "Install App"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void loadWidgetData(district);
                void loadIftarSpots(district);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-brand-gold/40 sm:py-2"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>{lang === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 sm:mt-5 sm:flex sm:flex-wrap">
          {(
            [
              ["all", lang === "bn" ? "সব উইজেট (১১)" : "All Widgets (11)"],
              ["prayer", lang === "bn" ? "নামাজ, কিবলা ও ইফতার" : "Prayer, Qibla & Iftar"],
              ["worship", lang === "bn" ? "তাসবিহ, দোয়া ও ৯৯ নাম" : "Tasbih, Dua & Names"],
              ["lifestyle", lang === "bn" ? "জার্নি, হেলথ ও কুইজ" : "Journey, Health & Quiz"]
            ] as const
          ).map(([catKey, catLabel]) => (
            <button
              key={catKey}
              type="button"
              onClick={() => setCategory(catKey)}
              className={`truncate rounded-full border px-2.5 py-2 text-center text-[11px] font-semibold transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                category === catKey
                  ? "border-brand-gold bg-brand-gold text-brand-deep"
                  : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white"
              }`}
            >
              {catLabel}
            </button>
          ))}
        </div>
      </section>

      {/* 3-step "put it on your phone" guide — tabs follow the detected phone */}
      <section className="rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-[#0B2B2B] via-[#071B1B] to-[#051313] p-5 shadow-2xl sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white sm:text-xl">
              <FiSmartphone className="h-4 w-4 text-brand-gold" />
              <span>{lang === "bn" ? "ফোনে উইজেট বসান — ৩ ধাপে" : "Put a widget on your phone — 3 steps"}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {lang === "bn"
                ? `${district.bnName} জেলার সময় অনুযায়ী। আপনার ফোন বেছে নিন, তারপর যেকোনো একটি উপায় অনুসরণ করুন।`
                : `Set for ${district.name}. Pick your phone, then follow any one option.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            {(["android", "ios"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPhone(p)}
                aria-pressed={phone === p}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  phone === p ? "bg-brand-gold text-brand-deep" : "text-slate-300 hover:text-white"
                }`}
              >
                {p === "ios" ? "iPhone" : "Android"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* Option 1: built-in Calendar widget, no extra app */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-gold/30 bg-brand-gold/[0.06] p-4">
            <div>
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                <FiCalendar className="h-4 w-4 text-brand-gold" />
                <span>{lang === "bn" ? "ক্যালেন্ডার উইজেট" : "Calendar widget"}</span>
                <span className="rounded-full bg-brand-gold px-2 py-0.5 text-[10px] font-bold text-brand-deep">
                  {lang === "bn" ? "সবচেয়ে সহজ" : "Easiest"}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {lang === "bn"
                  ? "বাড়তি কোনো অ্যাপ লাগে না। পরের সেহরি/ইফতার হোম স্ক্রিনে দেখাবে।"
                  : "No extra app. Shows the next Sehri/Iftar on your Home Screen."}
              </p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                {(phone === "ios"
                  ? lang === "bn"
                    ? [
                        "নিচের বাটনে ট্যাপ করে “Subscribe” দিন।",
                        "হোম স্ক্রিনের ফাঁকা জায়গায় চেপে ধরুন, উপরে “Edit” → “Add Widget” এ ট্যাপ করুন।",
                        "“Calendar” → “Up Next” বেছে “Add Widget” দিন।"
                      ]
                    : [
                        "Tap the button below, then “Subscribe”.",
                        "Long-press an empty spot on the Home Screen, tap “Edit” → “Add Widget”.",
                        "Choose “Calendar” → “Up Next” → “Add Widget”."
                      ]
                  : lang === "bn"
                    ? [
                        "নিচের বাটনে ট্যাপ করে Google Calendar-এ “Add” দিন।",
                        "হোম স্ক্রিনের ফাঁকা জায়গায় চেপে ধরে “Widgets” এ ট্যাপ করুন।",
                        "“Calendar” → “Schedule” উইজেট টেনে হোম স্ক্রিনে বসান।"
                      ]
                    : [
                        "Tap the button below, then “Add” in Google Calendar.",
                        "Long-press an empty spot on the Home Screen and tap “Widgets”.",
                        "Drag “Calendar” → “Schedule” onto the Home Screen."
                      ]
                ).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {phone === "android" && (
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  {lang === "bn"
                    ? "Google Calendar-এ সময়গুলো আসতে ১ দিন পর্যন্ত লাগতে পারে।"
                    : "Google Calendar can take up to a day to show the times."}
                </p>
              )}
            </div>
            <a
              href={calendarHref}
              target={phone === "android" ? "_blank" : undefined}
              rel="noopener noreferrer"
              onClick={() => trackEvent("calendar_webcal_subscribed", { district: district.name, source: "widget_guide", phone })}
              className="btn-gold inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition active:scale-95"
            >
              <FiCalendar className="h-3.5 w-3.5" />
              <span>
                {phone === "ios"
                  ? lang === "bn" ? "ক্যালেন্ডারে সাবস্ক্রাইব" : "Subscribe in Calendar"
                  : lang === "bn" ? "Google Calendar-এ যোগ করুন" : "Add to Google Calendar"}
              </span>
            </a>
          </div>

          {/* Option 2: iPhone = Scriptable live widget, Android = lock-screen wallpaper */}
          {phone === "ios" ? (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-teal/30 bg-brand-teal/[0.06] p-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-white">
                  <FiClock className="h-4 w-4 text-brand-teal" />
                  <span>{lang === "bn" ? "লাইভ কাউন্টডাউন উইজেট" : "Live countdown widget"}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {lang === "bn"
                    ? "R-Ramadhan ডিজাইনের আসল উইজেট। ফ্রি Scriptable অ্যাপ লাগে।"
                    : "A real R-Ramadhan styled widget. Needs the free Scriptable app."}
                </p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                  <li>
                    <a
                      href="https://apps.apple.com/app/scriptable/id1405459188"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-brand-teal underline underline-offset-2"
                    >
                      {lang === "bn" ? "App Store থেকে Scriptable ইনস্টল করুন" : "Install Scriptable from the App Store"}
                    </a>
                    .
                  </li>
                  <li>
                    {lang === "bn"
                      ? "নিচে উইজেট বেছে ডাউনলোড করুন, ফাইলটি খুলে “Add to My Scripts” দিন।"
                      : "Pick a widget below and download it, open the file and tap “Add to My Scripts”."}
                  </li>
                  <li>
                    {lang === "bn"
                      ? "হোম স্ক্রিনে চেপে ধরে “Edit” → “Add Widget” → “Scriptable” যোগ করুন, তারপর উইজেটে চেপে ধরে “Edit Widget” → Script-এ R-Ramadhan বেছে নিন।"
                      : "Long-press the Home Screen → “Edit” → “Add Widget” → “Scriptable”, then long-press the widget → “Edit Widget” → Script: pick R-Ramadhan."}
                  </li>
                </ol>
                <select
                  value={scriptWidgetType}
                  onChange={(e) => setScriptWidgetType(e.target.value as WidgetType)}
                  aria-label="Select iPhone widget"
                  className="mt-3 w-full rounded-xl border border-white/15 bg-brand-deep px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-brand-teal"
                >
                  {WIDGET_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <a
                  href={scriptableFileUrl(scriptWidgetType)}
                  download={`${SCRIPTABLE_WIDGET_NAMES[scriptWidgetType]}.scriptable`}
                  onClick={() => trackEvent("widget_scriptable_downloaded", { type: scriptWidgetType, district: district.name })}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-teal/40 bg-brand-teal/20 px-3 py-2.5 text-xs font-bold text-brand-teal transition hover:bg-brand-teal/30"
                >
                  <FiDownload className="h-3.5 w-3.5" />
                  <span>{lang === "bn" ? "উইজেট ফাইল ডাউনলোড" : "Download widget file"}</span>
                </a>
                <button
                  type="button"
                  onClick={() => void copyText(getScriptableCode(scriptWidgetType), "guide-script")}
                  className="block w-full text-center text-[10px] font-medium text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
                >
                  {copiedKey === "guide-script"
                    ? lang === "bn" ? "কোড কপি হয়েছে" : "Code copied"
                    : lang === "bn" ? "ফাইল না খুললে কোড কপি করে Scriptable-এ পেস্ট করুন" : "File won't open? Copy the code and paste it into Scriptable"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-teal/30 bg-brand-teal/[0.06] p-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-white">
                  <FiDownload className="h-4 w-4 text-brand-teal" />
                  <span>{lang === "bn" ? "লক-স্ক্রিন সময়সূচি" : "Lock-screen timetable"}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {lang === "bn"
                    ? "ফোন না খুলেই ৩০ দিনের সেহরি-ইফতার দেখুন।"
                    : "See all 30 days of Sehri & Iftar without unlocking."}
                </p>
                <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                  {(lang === "bn"
                    ? [
                        "নিচের বাটনে ট্যাপ করে ছবিটি ডাউনলোড করুন।",
                        "Gallery/Photos-এ ছবিটি খুলে ⋮ মেনুতে “Set as wallpaper” দিন।",
                        "“Lock screen” বেছে নিন।"
                      ]
                    : [
                        "Tap the button below to download the image.",
                        "Open it in Gallery/Photos, tap ⋮ → “Set as wallpaper”.",
                        "Choose “Lock screen”."
                      ]
                  ).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
              <a
                href={`/api/wallpaper/${districtSlug}`}
                download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}-wallpaper.png`}
                onClick={() => trackEvent("wallpaper_downloaded", { district: district.name, source: "widget_guide" })}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-teal/40 bg-brand-teal/20 px-3 py-2.5 text-xs font-bold text-brand-teal transition hover:bg-brand-teal/30"
              >
                <FiDownload className="h-3.5 w-3.5" />
                <span>{lang === "bn" ? "ওয়ালপেপার ডাউনলোড" : "Download wallpaper"}</span>
              </a>
            </div>
          )}

          {/* Option 3: install the app (an icon, not a widget — say so) */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-white">
                <FiSmartphone className="h-4 w-4 text-slate-200" />
                <span>{lang === "bn" ? "অ্যাপ আইকন" : "App icon"}</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                {lang === "bn"
                  ? "এটি উইজেট নয় — হোম স্ক্রিনে একটি আইকন, ১ ট্যাপে এই পেজ খুলবে।"
                  : "Not a widget — a Home Screen icon that opens this page in 1 tap."}
              </p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                {(phone === "ios"
                  ? lang === "bn"
                    ? ["Safari-তে এই পেজ খুলুন।", "নিচের Share বাটনে ট্যাপ করুন।", "“Add to Home Screen” → “Add” দিন।"]
                    : ["Open this page in Safari.", "Tap the Share button at the bottom.", "Tap “Add to Home Screen” → “Add”."]
                  : lang === "bn"
                    ? ["নিচের বাটনে ট্যাপ করুন।", "“Install” দিন।", "হোম স্ক্রিনে R-Ramadhan আইকন চলে আসবে।"]
                    : ["Tap the button below.", "Tap “Install”.", "The R-Ramadhan icon appears on your Home Screen."]
                ).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <button
              type="button"
              onClick={() => void triggerAddToHome()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-bold text-white transition hover:border-brand-gold/40"
            >
              <FiSmartphone className="h-3.5 w-3.5" />
              <span>{lang === "bn" ? "অ্যাপ ইনস্টল করুন" : "Install App"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Multi-Widget Bento Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* 0. Today at a Glance — 5 Daily Prayers Widget */}
        {showWidget("prayers") && (
          <section className={`${cardShellClass} md:col-span-2 lg:col-span-3`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand-gold">
                    {lang === "bn" ? "আজকের এক ঝলক" : "TODAY AT A GLANCE"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-200 sm:text-xs sm:font-medium sm:text-slate-300">
                    {lang === "bn"
                      ? `দৈনিক নামাজের সময়সূচি • ${district.bnName}`
                      : `Daily Prayer Times • ${district.name}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:hidden">
                  <a
                    href={calendarHref}
                    title={lang === "bn" ? "১-ট্যাপে ক্যালেন্ডার সাবস্ক্রাইব" : "1-Tap Subscribe Calendar"}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-[11px] font-semibold text-slate-200 hover:border-brand-gold/40 hover:text-brand-gold"
                  >
                    <FiCalendar className="h-3.5 w-3.5" />
                    <span>{lang === "bn" ? "ক্যালেন্ডার" : "Calendar"}</span>
                  </a>
                  <a
                    href={`/api/wallpaper/${districtSlug}`}
                    download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}-wallpaper.png`}
                    title={lang === "bn" ? "ওয়ালপেপার ডাউনলোড" : "Download Wallpaper"}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 text-[11px] font-semibold text-slate-200 hover:border-brand-teal/40 hover:text-brand-teal"
                  >
                    <FiDownload className="h-3.5 w-3.5" />
                    <span>PNG</span>
                  </a>
                  {renderIosCodeBtn("prayers")}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1.5 text-[11px] font-semibold text-brand-gold sm:w-auto sm:py-1">
                  <FiClock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {data
                      ? lang === "bn"
                        ? `${data.nextEvent.type === "sehri" ? "সেহরি বাকি" : "ইফতার বাকি"} ${toBanglaDigits(countdown)}`
                        : `TIME TO ${data.nextEvent.type === "sehri" ? "SEHRI" : "IFTAR"} ${countdown}`
                      : countdown}
                  </span>
                </span>
                <div className="hidden items-center gap-1.5 sm:flex">
                  <a
                    href={calendarHref}
                    title={lang === "bn" ? "১-ট্যাপে ক্যালেন্ডার সাবস্ক্রাইব" : "1-Tap Subscribe Calendar"}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-brand-gold"
                  >
                    <FiCalendar className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`/api/wallpaper/${districtSlug}`}
                    download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}-wallpaper.png`}
                    title={lang === "bn" ? "ওয়ালপেপার ডাউনলোড" : "Download Wallpaper"}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:border-brand-teal/40 hover:text-brand-teal"
                  >
                    <FiDownload className="h-3.5 w-3.5" />
                  </a>
                  {renderIosCodeBtn("prayers")}
                </div>
              </div>
            </div>

            {(() => {
              const now = new Date();
              const prayerList = [
                {
                  key: "fajr",
                  label: lang === "bn" ? "ফজর" : "FAJR",
                  time: data?.timings.fajr ?? "05:18",
                  icon: FiSunrise
                },
                {
                  key: "dhuhr",
                  label: lang === "bn" ? "যুহর" : "DHUHR",
                  time: data?.timings.dhuhr ?? "12:12",
                  icon: FiSun
                },
                {
                  key: "asr",
                  label: lang === "bn" ? "আসর" : "ASR",
                  time: data?.timings.asr ?? "16:20",
                  icon: FiCloud
                },
                {
                  key: "maghrib",
                  label: lang === "bn" ? "মাগরিব" : "MAGHRIB",
                  time: data?.timings.iftar ?? "17:55",
                  icon: FiSunset
                },
                {
                  key: "isha",
                  label: lang === "bn" ? "ইশা" : "ISHA",
                  time: data?.timings.isha ?? "19:22",
                  icon: FiMoon
                }
              ];

              const nextIdx = prayerList.findIndex((p) => toLocalDateTime(now, p.time) > now);
              const activeIdx = nextIdx === -1 ? 0 : nextIdx;

              return (
                <div className="my-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-2">
                  {prayerList.map((p, idx) => {
                    const Icon = p.icon;
                    const isNext = idx === activeIdx;
                    const timeStr = formatTo12Hour(p.time, lang).replace(/ AM| PM| পূর্বাহ্ণ| অপরাহ্ণ/g, "");
                    const periodStr = Number(p.time.split(":")[0]) >= 12 ? "PM" : "AM";
                    return (
                      <div
                        key={p.key}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 transition sm:flex-col sm:justify-center sm:px-1.5 sm:py-3 sm:text-center ${
                          idx === 4 ? "col-span-2 sm:col-span-1" : ""
                        } ${
                          isNext
                            ? "border-brand-gold bg-brand-gold/10 shadow-[0_0_24px_rgba(252,211,77,0.18)]"
                            : "border-white/10 bg-white/[0.03]"
                        }`}
                      >
                        <div className="flex items-center gap-2 sm:flex-col sm:gap-0">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider sm:text-[9px] ${
                              isNext ? "text-brand-gold" : "text-slate-400"
                            }`}
                          >
                            {p.label}
                          </span>
                          <Icon
                            className={`h-4 w-4 sm:my-1.5 ${
                              isNext ? "text-brand-gold" : "text-brand-teal"
                            }`}
                          />
                        </div>
                        <div className="flex items-baseline gap-1 sm:flex-col sm:items-center sm:gap-0">
                          <span className="text-sm font-bold text-white">
                            {timeStr}
                          </span>
                          <span className="text-[10px] text-slate-400 sm:text-[9px]">
                            {periodStr}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Quick Access Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { href: "/quran", label: lang === "bn" ? "কুরআন" : "Quran", icon: FiBookOpen },
                  { href: "/duas", label: lang === "bn" ? "দোয়া" : "Duas", icon: FiHeart },
                  { href: "/tasbih", label: lang === "bn" ? "তাসবিহ" : "Tasbih", icon: FiSun },
                  { href: "/qibla", label: lang === "bn" ? "কিবলা" : "Qibla", icon: FiCompass },
                  { href: "/calendar", label: lang === "bn" ? "ক্যালেন্ডার" : "Calendar", icon: FiCalendar }
                ].map((q) => {
                  const QIcon = q.icon;
                  return (
                    <Link
                      key={q.href}
                      href={q.href}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-brand-gold"
                    >
                      <QIcon className="h-3 w-3 text-brand-gold" />
                      <span>{q.label}</span>
                    </Link>
                  );
                })}
              </div>
              <Link
                href="/dashboard"
                className="text-[11px] font-semibold text-brand-teal hover:underline"
              >
                {lang === "bn" ? "ড্যাশবোর্ড →" : "Full Dashboard →"}
              </Link>
            </div>
          </section>
        )}

        {/* 1. Sehri & Iftar Widget */}
        {showWidget("ramadan") && (
          <section className={cardShellClass}>
            <div>
              <div ref={districtPickerRef} className="relative flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDistrictMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-xs font-semibold text-brand-gold transition hover:bg-brand-gold/20"
                >
                  <FiMapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {lang === "bn" ? `${district.bnName} জেলা` : `${district.name} District`}
                  </span>
                  <FiChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${districtMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>
                <div className="flex items-center gap-1.5">
                  <a
                    href={calendarHref}
                    title={lang === "bn" ? "১-ট্যাপে ক্যালেন্ডার সাবস্ক্রাইব" : "1-Tap Subscribe Calendar"}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-brand-gold"
                  >
                    <FiCalendar className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`/api/wallpaper/${districtSlug}`}
                    download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}-wallpaper.png`}
                    title={lang === "bn" ? "ওয়ালপেপার PNG" : "Download Wallpaper"}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 hover:border-brand-teal/40 hover:text-brand-teal"
                  >
                    <FiDownload className="h-3.5 w-3.5" />
                  </a>
                  {renderIosCodeBtn("ramadan")}
                </div>

                {districtMenuOpen && (
                  <div className="absolute top-10 left-0 right-0 z-30 rounded-2xl border border-brand-gold/35 bg-[#061816] p-3 shadow-2xl backdrop-blur-xl">
                    <div className="mb-2 flex items-center gap-2">
                      <div className="relative flex-1">
                        <FiSearch className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          autoFocus
                          value={districtSearch}
                          onChange={(e) => setDistrictSearch(e.target.value)}
                          placeholder={
                            lang === "bn"
                              ? "জেলা খুঁজুন (যেমন: শরীয়তপুর)..."
                              : "Search district (e.g. Dhaka, Sylhet)..."
                          }
                          className="h-8 w-full rounded-xl border border-white/15 bg-white/5 pr-2.5 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDistrictMenuOpen(false);
                          setDistrictSearch("");
                        }}
                        aria-label="Close district search"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition hover:border-red-400/40 hover:text-white"
                      >
                        <FiX className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                      {searchDistricts(districtSearch).map((d) => {
                        const active = d.name === district.name;
                        return (
                          <button
                            key={d.name}
                            type="button"
                            onClick={() => {
                              setDistrict(d);
                              setDistrictMenuOpen(false);
                              setDistrictSearch("");
                              const cur = loadSettings();
                              saveSettings({
                                ...cur,
                                city: d.name,
                                locationLabel: `${d.name}, ${d.country}`,
                                lat: d.lat,
                                lon: d.lon,
                                useGPS: false
                              });
                              void loadWidgetData(d);
                              void loadIftarSpots(d);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                              active
                                ? "bg-brand-gold/20 font-bold text-brand-gold"
                                : "text-slate-300 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            <span>{lang === "bn" ? d.bnName : d.name}</span>
                            <span className="text-[10px] text-slate-400">
                              {lang === "bn" ? d.name : d.bnName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="my-5 text-center">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
                  <FiClock className="h-3.5 w-3.5 text-brand-gold" />
                  <span>
                    {data
                      ? lang === "bn"
                        ? `${data.nextEvent.labelBn} বাকি`
                        : `${data.nextEvent.label} In`
                      : lang === "bn"
                        ? "লোড হচ্ছে..."
                        : "Loading..."}
                  </span>
                </p>
                <p className="mt-1.5 font-display text-4xl font-bold tracking-tight tabular-nums text-white sm:text-5xl">
                  {lang === "bn" ? toBanglaDigits(countdown) : countdown}
                </p>
                {data && (
                  <p className="mt-1 text-[11px] text-brand-sand">
                    {data.date.gregorian}
                    {data.date.ramadanDay
                      ? ` • ${lang === "bn" ? `${toBanglaDigits(data.date.ramadanDay)} রমযান` : `Ramadan ${data.date.ramadanDay}`}`
                      : ""}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 text-center">
                <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <FiSunrise className="h-3 w-3 text-brand-gold" />
                  <span>{lang === "bn" ? "সাহরী" : "Sehri"}</span>
                </p>
                <p className="mt-1 text-xs font-bold text-white">
                  {data ? formatTo12Hour(data.timings.sehriEnd, lang) : "--:--"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 text-center">
                <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <FiSunrise className="h-3 w-3 text-brand-teal" />
                  <span>{lang === "bn" ? "ফজর" : "Fajr"}</span>
                </p>
                <p className="mt-1 text-xs font-bold text-white">
                  {data ? formatTo12Hour(data.timings.fajr, lang) : "--:--"}
                </p>
              </div>
              <div className="rounded-2xl border border-brand-gold/30 bg-brand-gold/10 p-2.5 text-center">
                <p className="flex items-center justify-center gap-1 text-[10px] text-brand-gold">
                  <FiMoon className="h-3 w-3" />
                  <span>{lang === "bn" ? "ইফতার" : "Iftar"}</span>
                </p>
                <p className="mt-1 text-xs font-bold text-brand-gold">
                  {data ? formatTo12Hour(data.timings.iftar, lang) : "--:--"}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 2. Pocket Tasbih Widget */}
        {showWidget("tasbih") && (
          <section className={cardShellClass}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                <FiMoon className="h-3.5 w-3.5" />
                {lang === "bn" ? "পকেট তাসবিহ" : "Pocket Tasbih"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSoundOn((v) => !v)}
                  aria-label="Toggle tasbih sound"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200"
                >
                  {soundOn ? <FiVolume2 className="h-3.5 w-3.5" /> : <FiVolumeX className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTasbihCount(0);
                    localStorage.setItem("tasbih_count", "0");
                  }}
                  aria-label="Reset tasbih"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-300"
                >
                  <FiRotateCcw className="h-3.5 w-3.5" />
                </button>
                {renderIosCodeBtn("tasbih")}
              </div>
            </div>

            <div className="my-3 flex flex-col items-center text-center">
              <div className="flex flex-wrap justify-center gap-1">
                {TASBIH_DHIKRS.map((d, idx) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setDhikrIdx(idx)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                      dhikrIdx === idx
                        ? "bg-brand-gold text-brand-deep"
                        : "bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="font-arabic mt-3 text-xl text-brand-gold">
                {TASBIH_DHIKRS[dhikrIdx].arabic}
              </p>
              <button
                type="button"
                onClick={handleTasbihTap}
                className="mt-3 flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 border-brand-gold/40 bg-brand-emerald/25 shadow-[0_0_30px_rgba(252,211,77,0.15)] transition active:scale-95"
              >
                <span className="font-display text-3xl font-bold text-white">
                  {lang === "bn" ? toBanglaDigits(tasbihCount) : tasbihCount}
                </span>
                <span className="text-[9px] uppercase tracking-widest text-brand-sand">
                  {lang === "bn" ? "ট্যাপ" : "TAP"}
                </span>
              </button>
            </div>

            <Link
              href="/tasbih"
              className="text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "ফুল তাসবিহ ওপেন করুন →" : "Open Full Tasbih →"}
            </Link>
          </section>
        )}

        {/* 3. Daily Dua Widget */}
        {showWidget("dua") && (
          <section className={cardShellClass}>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                  <FiHeart className="h-3.5 w-3.5" />
                  {lang === "bn" ? activeDua.title.bn : activeDua.title.en}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDuaIdx((i) => (i + 1) % WIDGET_DUAS.length)}
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-brand-gold/40"
                  >
                    {lang === "bn" ? "পরেরটি →" : "Next →"}
                  </button>
                  {renderIosCodeBtn("dua")}
                </div>
              </div>
              <p className="font-arabic pt-1 text-right text-xl leading-loose text-white">
                {activeDua.arabic}
              </p>
              <p className="text-[11px] italic text-brand-sand">
                {lang === "bn" ? activeDua.transliteration.bn : activeDua.transliteration.en}
              </p>
              <p className="text-xs leading-relaxed text-slate-300">
                {lang === "bn" ? activeDua.translation.bn : activeDua.translation.en}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    `${activeDua.arabic}\n${lang === "bn" ? activeDua.translation.bn : activeDua.translation.en}`,
                    "dua"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-[11px] font-semibold text-brand-gold"
              >
                {copiedKey === "dua" ? <FiCheck className="h-3 w-3" /> : <FiCopy className="h-3 w-3" />}
                <span>{copiedKey === "dua" ? "Copied!" : lang === "bn" ? "কপি" : "Copy"}</span>
              </button>
              <Link href="/duas" className="text-[11px] font-medium text-brand-teal hover:underline">
                {lang === "bn" ? "সব দোয়া →" : "All Duas →"}
              </Link>
            </div>
          </section>
        )}

        {/* 4. 99 Names Widget */}
        {showWidget("names") && (
          <section className={cardShellClass}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                <FiStar className="h-3.5 w-3.5" />
                {lang === "bn" ? "আসমাউল হুসনা" : "99 Names"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setNameIdx((i) => (allNames.length ? (i + 1) % allNames.length : 0))
                  }
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-brand-gold/40"
                >
                  {lang === "bn" ? "পরের নাম →" : "Next →"}
                </button>
                {renderIosCodeBtn("names")}
              </div>
            </div>

            {activeName ? (
              <div className="my-4 text-center">
                <span className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold text-brand-gold">
                  #{lang === "bn" ? toBanglaDigits(activeName.id) : activeName.id}
                </span>
                <p className="font-arabic mt-2.5 text-4xl font-bold text-white">{activeName.arabic}</p>
                <p className="mt-2 text-sm font-bold text-brand-sand">{activeName.transliteration}</p>
                <p className="mt-1 text-xs text-slate-300">
                  {lang === "bn" ? activeName.bn_meaning : activeName.en_meaning}
                </p>
              </div>
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">Loading 99 Names...</p>
            )}

            <Link
              href="/names"
              className="border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "সব ৯৯ নাম দেখুন →" : "Explore All 99 Names →"}
            </Link>
          </section>
        )}

        {/* 5. Free Iftar Live Widget */}
        {showWidget("iftar") && (
          <section className={cardShellClass}>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                  <FiGift className="h-3.5 w-3.5" />
                  {lang === "bn"
                    ? `${district.bnName} ফ্রি ইফতার`
                    : `Free Iftar • ${district.name}`}
                </span>
                <div className="flex items-center gap-1.5">
                  {renderIosCodeBtn("iftar")}
                </div>
              </div>

              {iftarLoading ? (
                <p className="py-6 text-center text-xs text-slate-400">Loading live spots...</p>
              ) : iftarSpots.length > 0 ? (
                <div className="space-y-2">
                  {iftarSpots.map((spot) => (
                    <div
                      key={spot.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{spot.name}</p>
                        <p className="truncate text-[10px] text-slate-400">
                          {spot.iftarMenu || spot.address || spot.distributionTime || "Free Iftar"}
                        </p>
                      </div>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lon}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-teal/40 bg-brand-teal/15 px-2.5 py-1 text-[10px] font-semibold text-brand-teal"
                      >
                        <span>{lang === "bn" ? "ম্যাপ" : "Go"}</span>
                        <FiExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                  {lang === "bn"
                    ? "এই এলাকায় এখনো কোনো ফ্রি ইফতার পোস্ট পাওয়া যায়নি।"
                    : "No nearby Free Iftar spots posted yet."}
                </div>
              )}
            </div>

            <Link
              href="/iftar"
              className="mt-4 border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "সম্পূর্ণ ইফতার হাব →" : "Open Iftar Hub →"}
            </Link>
          </section>
        )}

        {/* 6. 30-Day Ramadan Journey & Eid Countdown Widget */}
        {showWidget("journey") && (
          <section className={cardShellClass}>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                  <FiCalendar className="h-3.5 w-3.5" />
                  {lang === "bn" ? "৩০ দিন ও ঈদ" : "30-Day & Eid"}
                </span>
                <div className="flex items-center gap-1.5">
                  {renderIosCodeBtn("journey")}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3">
                  <p className="text-[10px] text-emerald-200">{lang === "bn" ? "রোজা" : "Fasted"}</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {lang === "bn" ? toBanglaDigits(journeyStats.fasted) : journeyStats.fasted}/
                    {lang === "bn" ? "৩০" : "30"}
                  </p>
                </div>
                <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-3">
                  <p className="text-[10px] text-rose-200">{lang === "bn" ? "কাজা" : "Qaza"}</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">
                    {lang === "bn" ? toBanglaDigits(journeyStats.qaza) : journeyStats.qaza}
                  </p>
                </div>
                <div className="rounded-2xl border border-brand-gold/30 bg-brand-gold/10 p-3">
                  <p className="text-[10px] text-brand-gold">{lang === "bn" ? "ঈদ বাকি" : "Eid In"}</p>
                  <p className="mt-1 font-display text-xl font-bold text-brand-gold">
                    {lang === "bn"
                      ? `${toBanglaDigits(journeyStats.eidDaysLeft)} দিন`
                      : `${journeyStats.eidDaysLeft}d`}
                  </p>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all"
                  style={{ width: `${Math.min(100, Math.round((journeyStats.fasted / 30) * 100))}%` }}
                />
              </div>
            </div>

            <Link
              href="/journey"
              className="mt-4 border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "৩০ দিনের জার্নি খুলুন →" : "Open 30-Day Journey →"}
            </Link>
          </section>
        )}

        {/* 7. Qibla Direction Widget */}
        {showWidget("qibla") && (
          <section className={cardShellClass}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                <FiCompass className="h-3.5 w-3.5" />
                {lang === "bn" ? `কিবলার দিক • ${district.bnName}` : `Qibla • ${district.name}`}
              </span>
              <div className="flex items-center gap-1.5">
                {renderIosCodeBtn("qibla")}
              </div>
            </div>

            <div className="my-4 flex flex-col items-center">
              <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-brand-gold/35 bg-white/[0.03]">
                <span className="absolute top-1.5 text-[9px] font-bold text-slate-400">N</span>
                <div
                  className="flex h-20 w-20 items-center justify-center transition-transform duration-500"
                  style={{ transform: `rotate(${qiblaAngle}deg)` }}
                >
                  <div className="flex flex-col items-center">
                    <div className="h-8 w-1.5 rounded-full bg-brand-gold shadow-[0_0_12px_rgba(252,211,77,0.8)]" />
                    <div className="h-6 w-1 rounded-full bg-slate-600" />
                  </div>
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {lang === "bn" ? `${toBanglaDigits(qiblaAngle)}°` : `${qiblaAngle}°`}
              </p>
              <p className="text-[11px] text-slate-400">
                {lang === "bn" ? "উত্তর দিক থেকে কাবার কৌণিক দিক" : "Bearing from True North to Kaaba"}
              </p>
            </div>

            <Link
              href="/qibla"
              className="border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "লাইভ কম্পাস খুলুন →" : "Open Live Compass →"}
            </Link>
          </section>
        )}

        {/* 8. Hydration & Health Tracker Widget */}
        {showWidget("health") && (
          <section className={cardShellClass}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                <FiDroplet className="h-3.5 w-3.5" />
                {lang === "bn" ? "পানি ও স্বাস্থ্য" : "Hydration Tracker"}
              </span>
              <div className="flex items-center gap-1.5">
                {renderIosCodeBtn("health")}
              </div>
            </div>

            <div className="my-4 space-y-3 text-center">
              <p className="font-display text-4xl font-bold text-white">
                {lang === "bn" ? toBanglaDigits(waterGlasses) : waterGlasses}
                <span className="text-lg text-slate-400">/{lang === "bn" ? "৮" : "8"}</span>
              </p>
              <p className="text-xs text-slate-300">
                {lang === "bn" ? "গ্লাস পানি (ইফতার থেকে সেহরি)" : "Glasses of water (Iftar to Sehri)"}
              </p>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-brand-teal transition-all"
                  style={{ width: `${Math.min(100, Math.round((waterGlasses / 8) * 100))}%` }}
                />
              </div>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => updateWater(-1)}
                  className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => updateWater(1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-brand-teal/40 bg-brand-teal/15 px-4 py-1.5 text-xs font-bold text-brand-teal hover:bg-brand-teal/25"
                >
                  <FiPlus className="h-3.5 w-3.5" />
                  <span>{lang === "bn" ? "১ গ্লাস যোগ" : "Add Glass"}</span>
                </button>
              </div>
            </div>

            <Link
              href="/health"
              className="border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "হেলথ গাইড দেখুন →" : "Open Health Guide →"}
            </Link>
          </section>
        )}

        {/* 9. Daily Islamic Quiz Mini-Widget */}
        {showWidget("quiz") && (
          <section className={cardShellClass}>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                  <FiHelpCircle className="h-3.5 w-3.5" />
                  {lang === "bn" ? "কুইজ চ্যালেঞ্জ" : "Quick Quiz"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setQuizIdx((i) => (i + 1) % WIDGET_QUIZZES.length);
                      setSelectedOption(null);
                    }}
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-brand-gold/40"
                  >
                    {lang === "bn" ? "পরের প্রশ্ন →" : "Next →"}
                  </button>
                  {renderIosCodeBtn("quiz")}
                </div>
              </div>

              <p className="text-xs font-semibold leading-relaxed text-white">
                {lang === "bn" ? currentQuiz.qBn : currentQuiz.qEn}
              </p>

              <div className="space-y-1.5">
                {(lang === "bn" ? currentQuiz.optionsBn : currentQuiz.optionsEn).map((opt, idx) => {
                  const isPicked = selectedOption === idx;
                  const isCorrect = idx === currentQuiz.answerIdx;
                  const showResult = selectedOption !== null;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                        showResult && isCorrect
                          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                          : showResult && isPicked && !isCorrect
                            ? "border-red-400/50 bg-red-500/20 text-red-200"
                            : "border-white/10 bg-white/5 text-slate-200 hover:border-brand-gold/40"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <Link
              href="/quiz"
              className="mt-4 border-t border-white/10 pt-3 text-center text-[11px] font-medium text-brand-teal hover:underline"
            >
              {lang === "bn" ? "১০০+ কুইজ খেলুন →" : "Play 100+ Quiz →"}
            </Link>
          </section>
        )}

        {/* 10. Luxury Smart Watch Faces Widget */}
        {showWidget("watch") && (
          <section className={cardShellClass}>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-gold">
                  <FiClock className="h-3.5 w-3.5" />
                  {lang === "bn" ? "স্মার্ট ওয়াচ ফেস" : "Watch Faces"}
                </span>
                <div className="flex items-center gap-1.5">
                  {renderIosCodeBtn("watch")}
                </div>
              </div>

              <WatchFacesWidget
                compact
                countdownLabel={
                  data
                    ? lang === "bn"
                      ? data.nextEvent.type === "sehri"
                        ? "সেহরি বাকি"
                        : "ইফতার বাকি"
                      : data.nextEvent.type === "sehri"
                        ? "Time to Sehri"
                        : "Time to Iftar"
                    : undefined
                }
                countdownValue={lang === "bn" ? toBanglaDigits(countdown) : countdown}
              />
            </div>
          </section>
        )}
      </div>

      {/* Home Screen, Calendar .ics & Wallpaper Tools */}
      <section className="rounded-3xl border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/35 via-brand-deep/85 to-brand-deep p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white sm:text-xl">
              <FiSmartphone className="h-4 w-4 text-brand-gold" />
              <span>
                {lang === "bn"
                  ? "ফোনে সেভ করুন, ক্যালেন্ডার ও ওয়ালপেপার"
                  : "Save to Phone, Calendar & Wallpaper"}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {lang === "bn"
                ? `১ ক্লিকে ফোনের হোম স্ক্রিনে অ্যাপ সেভ করুন, অথবা ${district.bnName} জেলার ২০২৭ ক্যালেন্ডার ও ওয়ালপেপার ডাউনলোড করুন।`
                : `Pin the app to your Home Screen in 1 tap, or download ${district.name} 2027 calendar & wallpaper.`}
            </p>
          </div>
          <span className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-[11px] font-semibold text-brand-gold">
            {lang === "bn" ? `${district.bnName} জেলা` : `${district.name} District`}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* 1. Pin App / Widget to Home Screen */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-gold/30 bg-brand-gold/[0.06] p-4 transition hover:border-brand-gold/50">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-gold/40 bg-brand-gold/20 text-brand-gold">
                <FiSmartphone className="h-4 w-4" />
              </div>
              <p className="mt-2.5 text-xs font-bold text-white">
                {lang === "bn" ? "অ্যাপ ইনস্টল করুন" : "Install the App"}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                {lang === "bn"
                  ? "Android-এ ১ ক্লিকে হোম স্ক্রিনে অ্যাপ আইকন আসবে, আর iPhone-এ সহজ ২ ধাপের গাইড দেখাবে।"
                  : "1-tap Home Screen install on Android, or quick 2-step Safari guide on iPhone."}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const cached = (
                  window as unknown as {
                    __rramadhanInstallPrompt?: {
                      prompt: () => Promise<void>;
                      userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
                    };
                  }
                ).__rramadhanInstallPrompt;
                if (cached) {
                  await cached.prompt();
                  await cached.userChoice;
                } else {
                  window.dispatchEvent(new Event("rramadhan:open-install"));
                }
              }}
              className="btn-gold inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition active:scale-95"
            >
              <FiSmartphone className="h-3.5 w-3.5" />
              <span>{lang === "bn" ? "অ্যাপ ইনস্টল করুন" : "Install App"}</span>
            </button>
          </div>

          {/* 2. Calendar 1-Tap Subscribe (webcal://) + .ics */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-brand-gold/35">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
                <FiCalendar className="h-4 w-4" />
              </div>
              <p className="mt-2.5 text-xs font-bold text-white">
                {lang === "bn" ? "১-ট্যাপ ক্যালেন্ডার উইজেট" : "1-Tap Calendar Subscribe"}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                {lang === "bn"
                  ? "কোনো ফাইল ইমপোর্ট ছাড়াই ১ ট্যাপে Apple/Google ক্যালেন্ডারে ৩০ দিনের সেহরি-ইফতার যোগ হবে। ১০ মিনিট আগের অ্যালার্ম Apple ক্যালেন্ডারে আসে; Google ক্যালেন্ডারে নোটিফিকেশন নিজে চালু করুন।"
                  : "Subscribe in 1 tap—no manual import. Adds 30 days of Sehri & Iftar. 10-min alarms come through on Apple Calendar; on Google Calendar turn notifications on yourself."}
              </p>
            </div>
            <div className="space-y-1.5">
              <a
                href={calendarHref}
                onClick={() => trackEvent("calendar_webcal_subscribed", { district: district.name, source: "widget" })}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-gold/35 bg-brand-gold/15 px-3 py-2 text-[11px] font-bold text-brand-gold transition hover:bg-brand-gold/25"
              >
                <FiCalendar className="h-3.5 w-3.5" />
                <span>{lang === "bn" ? "১-ট্যাপ সাবস্ক্রাইব" : "1-Tap Subscribe Calendar"}</span>
              </a>
              <a
                href={`/api/cal/${districtSlug}`}
                download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}.ics`}
                onClick={() => trackEvent("calendar_ics_downloaded", { district: district.name, source: "widget" })}
                className="block text-center text-[10px] font-medium text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
              >
                {lang === "bn" ? "অথবা .ics ফাইল ডাউনলোড করুন" : "Or download .ics file"}
              </a>
            </div>
          </div>

          {/* 3. Wallpaper PNG */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-brand-teal/35">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-teal/30 bg-brand-teal/15 text-brand-teal">
                <FiDownload className="h-4 w-4" />
              </div>
              <p className="mt-2.5 text-xs font-bold text-white">
                {lang === "bn" ? "লক-স্ক্রিন ওয়ালপেপার" : "Lock-Screen Wallpaper"}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                {lang === "bn"
                  ? "৩০ দিনের ২০২৭ সময়সূচি HD ছবি হিসেবে ডাউনলোড করে ফোনের ওয়ালপেপার দিন।"
                  : "Download a 30-day 2027 HD timetable image for your lock screen."}
              </p>
            </div>
            <a
              href={`/api/wallpaper/${encodeURIComponent(district.name.toLowerCase().replace(/\s+/g, "-"))}`}
              download={`r-ramadhan-2027-${district.name.toLowerCase().replace(/\s+/g, "-")}-wallpaper.png`}
              onClick={() => trackEvent("wallpaper_downloaded", { district: district.name, source: "widget" })}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-teal/35 bg-brand-teal/15 px-3 py-2 text-[11px] font-bold text-brand-teal transition hover:bg-brand-teal/25"
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>{lang === "bn" ? "ডাউনলোড PNG" : "Download PNG"}</span>
            </a>
          </div>
        </div>

        {/* Collapsible Developer / Advanced Tools */}
        <div className="mt-4 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setShowAdvancedTools((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 transition hover:text-white"
          >
            <FiCode className="h-3.5 w-3.5" />
            <span>
              {showAdvancedTools
                ? lang === "bn"
                  ? "অ্যাডভান্সড / ডেভেলপার টুলস লুকান"
                  : "Hide Developer / Advanced Tools"
                : lang === "bn"
                  ? "ডেভেলপার টুলস (Website Embed, API & iOS Scriptable)"
                  : "Developer Tools (Website Embed, JSON API & iOS Scriptable)"}
            </span>
            <FiChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showAdvancedTools ? "rotate-180" : ""}`}
            />
          </button>

          {showAdvancedTools && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* 1. Website Embed <iframe> */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-200">
                      <FiCode className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-xs font-bold text-white">
                      {lang === "bn" ? "ওয়েবসাইট এম্বেড (<iframe>)" : "Website Embed (<iframe>)"}
                    </p>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {lang === "bn"
                      ? "মসজিদ, স্কুল বা নিউজ ওয়েবসাইটে এই কোডটি বসালে সেখানে লাইভ সেহরি-ইফতার কার্ড দেখাবে।"
                      : "Paste this snippet into any mosque, school, or news site to display live Sehri & Iftar times."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const origin =
                      typeof window !== "undefined"
                        ? window.location.origin
                        : SITE_URL;
                    const iframeCode = `<iframe src="${origin}/embed?district=${encodeURIComponent(district.name)}" width="360" height="250" style="border:0;border-radius:20px;overflow:hidden;" loading="lazy"></iframe>`;
                    void copyText(iframeCode, "embed");
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:border-brand-gold/40"
                >
                  {copiedKey === "embed" ? (
                    <FiCheck className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <FiCopy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === "embed" ? "Copied!" : lang === "bn" ? "Embed কোড কপি" : "Copy Embed <iframe>"}</span>
                </button>
              </div>

              {/* 2. Widget JSON API */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
                      <FiCopy className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-xs font-bold text-white">
                      {lang === "bn" ? "লাইভ JSON API" : "Widget JSON API"}
                    </p>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {lang === "bn"
                      ? "আজকের সেহরি, ইফতার, নামাজ, দোয়া ও ৯৯ নামের লাইভ JSON ডেটা — Shortcuts বা কাস্টম অ্যাপের জন্য।"
                      : "Live JSON endpoint with today's timings, Dua & 99 Names for Shortcuts or custom apps."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(apiUrl, "api")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-gold/35 bg-brand-gold/15 px-3 py-2 text-[11px] font-bold text-brand-gold transition hover:bg-brand-gold/25"
                >
                  {copiedKey === "api" ? <FiCheck className="h-3.5 w-3.5" /> : <FiCopy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "api" ? "Copied!" : lang === "bn" ? "API লিংক কপি" : "Copy Widget API URL"}</span>
                </button>
              </div>

              {/* 3. iPhone Scriptable */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-teal/30 bg-brand-teal/15 text-brand-teal">
                      <FiSmartphone className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-xs font-bold text-white">
                      {lang === "bn" ? "iPhone Scriptable কোড" : "iOS Scriptable Code"}
                    </p>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                    {lang === "bn"
                      ? "যেকোনো উইজেট বেছে কোড কপি করে iPhone-এর Scriptable অ্যাপে পেস্ট করুন।"
                      : "Pick any widget below and paste its code into Scriptable on iPhone."}
                  </p>
                  <select
                    value={scriptWidgetType}
                    onChange={(e) => setScriptWidgetType(e.target.value as WidgetType)}
                    aria-label="Select iOS Scriptable widget"
                    className="mt-2 w-full rounded-xl border border-white/15 bg-brand-deep px-2.5 py-1.5 text-[11px] font-semibold text-white outline-none focus:border-brand-teal"
                  >
                    {WIDGET_OPTIONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(getScriptableCode(scriptWidgetType), "script")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-teal/35 bg-brand-teal/15 px-3 py-2 text-[11px] font-bold text-brand-teal transition hover:bg-brand-teal/25"
                >
                  {copiedKey === "script" ? <FiCheck className="h-3.5 w-3.5" /> : <FiCode className="h-3.5 w-3.5" />}
                  <span>{copiedKey === "script" ? "Copied!" : lang === "bn" ? "iOS কোড কপি" : "Copy iOS Scriptable Code"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function WidgetPage() {
  return <WidgetHubContent />;
}
