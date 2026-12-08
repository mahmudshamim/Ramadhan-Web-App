"use client";

import { useEffect, useState } from "react";
import {
  FiActivity,
  FiCheck,
  FiDroplet,
  FiHeart,
  FiMinus,
  FiMoon,
  FiPlus,
  FiSun,
  FiSunrise,
  FiSunset
} from "react-icons/fi";
import { loadWater, updateToday } from "../../lib/water";
import { getLocalDateKey, loadJSON, saveJSON } from "../../lib/storage";
import { useLang } from "../../lib/i18n";
import { toBanglaDigits } from "../../lib/i18n-utils";

const ENERGY_KEY = "rramadhan_health_energy_v1";

export default function HealthPage() {
  const { t, lang } = useLang();
  const [glasses, setGlasses] = useState(0);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [bmi, setBmi] = useState<number | null>(null);
  const [energyLevel, setEnergyLevel] = useState<"low" | "medium" | "high" | null>(null);
  const [mealTab, setMealTab] = useState<"sehri" | "iftar">("sehri");
  const [tipTab, setTipTab] = useState<"hydration" | "energy" | "sleep" | "digestion">("hydration");

  const waterGoal = 10;

  useEffect(() => {
    const todayKey = getLocalDateKey();
    const entry = loadWater().find((item) => item.date === todayKey);
    if (entry) setGlasses(entry.glasses);

    const savedEnergy = loadJSON<{ date: string; level: "low" | "medium" | "high" }>(ENERGY_KEY);
    if (savedEnergy && savedEnergy.date === todayKey) {
      setEnergyLevel(savedEnergy.level);
    }
  }, []);

  const setWaterCount = (nextCount: number) => {
    const clamped = Math.max(0, Math.min(waterGoal + 5, nextCount));
    setGlasses(clamped);
    updateToday(clamped);
  };

  const adjust = (delta: number) => setWaterCount(glasses + delta);

  const selectEnergy = (level: "low" | "medium" | "high") => {
    setEnergyLevel(level);
    saveJSON(ENERGY_KEY, { date: getLocalDateKey(), level });
  };

  const calculateBMI = () => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (h > 0 && w > 0) {
      const heightInMeters = h / 100;
      const calculatedBMI = w / (heightInMeters * heightInMeters);
      setBmi(parseFloat(calculatedBMI.toFixed(1)));
    }
  };

  const getBMICategory = (val: number) => {
    if (val < 18.5) return lang === "bn" ? "কম ওজন" : "Underweight";
    if (val < 25) return lang === "bn" ? "স্বাভাবিক" : "Normal";
    if (val < 30) return lang === "bn" ? "অতিরিক্ত ওজন" : "Overweight";
    return lang === "bn" ? "স্থূলতা" : "Obese";
  };

  const getBMIColor = (val: number) => {
    if (val < 18.5) return "text-brand-gold";
    if (val < 25) return "text-brand-teal";
    if (val < 30) return "text-amber-400";
    return "text-red-400";
  };

  const energyLabels: Record<"low" | "medium" | "high", string> = {
    low: lang === "bn" ? "কম" : "Low",
    medium: lang === "bn" ? "মাঝারি" : "Medium",
    high: lang === "bn" ? "বেশি" : "High"
  };

  const healthTips = {
    hydration:
      lang === "bn"
        ? [
            "ইফতার থেকে সেহরি পর্যন্ত ৮-১০ গ্লাস পানি পান করুন",
            "ক্যাফেইন এড়িয়ে চলুন, এটি পানিশূন্যতা বাড়ায়",
            "তরমুজ, শসা জাতীয় পানিযুক্ত ফল খান"
          ]
        : [
            "Drink 8–10 glasses of water between Iftar and Sehri",
            "Limit caffeine as it increases dehydration",
            "Include water-rich fruits like watermelon and cucumber"
          ],
    energy:
      lang === "bn"
        ? [
            "সেহরিতে জটিল কার্বোহাইড্রেট খান (ওটস, বাদামী চাল)",
            "ইফতারে খেজুর দিয়ে শুরু করুন দ্রুত শক্তির জন্য",
            "দিনের বেলা অতিরিক্ত পরিশ্রম এড়িয়ে চলুন"
          ]
        : [
            "Choose complex carbs at Sehri (oats, brown rice)",
            "Start Iftar with dates for natural instant energy",
            "Avoid heavy physical exertion during peak afternoon hours"
          ],
    sleep:
      lang === "bn"
        ? [
            "রাতে ৭-৮ ঘণ্টা ঘুমের চেষ্টা করুন",
            "দুপুরে ২০-৩০ মিনিট বিশ্রাম নিন",
            "সেহরির আগে খুব ভারী খাবার এড়িয়ে চলুন"
          ]
        : [
            "Aim for 7–8 hours of total rest across night and afternoon",
            "Take a refreshing 20–30 minute midday power nap",
            "Avoid overly heavy or spicy meals right before sleep"
          ],
    digestion:
      lang === "bn"
        ? [
            "ইফতারে ধীরে ধীরে খান, অতিরিক্ত খাবেন না",
            "ভাজাপোড়া কম খান",
            "ইফতারের পরে হালকা হাঁটুন"
          ]
        : [
            "Eat slowly at Iftar and avoid overeating",
            "Limit deep-fried and oily dishes",
            "Take a gentle 10–15 minute walk after Iftar"
          ]
  };

  const mealSuggestions = {
    sehri:
      lang === "bn"
        ? [
            "ওটমিল + কলা + বাদাম",
            "রুটি/পরোটা + ডিম + সবজি",
            "বাদামী রুটি + পনির + দুধ",
            "খিচুড়ি + সবজি + দই"
          ]
        : [
            "Oatmeal + Banana + Almonds",
            "Whole-wheat Roti + Eggs + Vegetables",
            "Brown Bread + Cheese + Milk",
            "Khichuri + Vegetables + Yogurt"
          ],
    iftar:
      lang === "bn"
        ? [
            "খেজুর + পানি + মৌসুমি ফল",
            "ছোলা + শসা + লেবুর শরবত",
            "হালিম + ফ্রেশ সালাদ",
            "ফলের চাট + টক দই"
          ]
        : [
            "Dates + Water + Seasonal Fruits",
            "Chickpeas + Cucumber + Lemon Sherbet",
            "Haleem + Fresh Garden Salad",
            "Fruit Chaat + Yogurt"
          ]
  };

  const waterPercent = Math.min(100, Math.round((glasses / waterGoal) * 100));

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-10 pb-28 sm:gap-8 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
          {lang === "bn" ? "রমাদান সুস্থতা ও পুষ্টি" : "Ramadan Wellness & Hydration"}
        </p>
        <h1 className="font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
          {t("health.title")}
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">{t("health.subtitle")}</p>
      </header>

      {/* 3-Card Unified KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-brand-teal/25 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-teal">
              {lang === "bn" ? "পানি পান" : "Water Intake"}
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
              {lang === "bn" ? toBanglaDigits(glasses) : glasses}/
              {lang === "bn" ? toBanglaDigits(waterGoal) : waterGoal}{" "}
              <span className="text-sm font-normal text-slate-300">
                {lang === "bn" ? "গ্লাস" : "glasses"}
              </span>
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-brand-teal/30 bg-brand-teal/15 text-brand-teal">
            <FiDroplet className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-brand-gold/25 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-gold">
              BMI
            </p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
              {bmi ? (lang === "bn" ? toBanglaDigits(bmi) : bmi) : "--"}{" "}
              {bmi && (
                <span className={`text-xs font-semibold ${getBMIColor(bmi)}`}>
                  • {getBMICategory(bmi)}
                </span>
              )}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
            <FiActivity className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-brand-deep/65 p-5 shadow-lg backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-sand">
              {lang === "bn" ? "শক্তি লেভেল" : "Energy Level"}
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {energyLevel ? energyLabels[energyLevel] : "--"}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-brand-sand">
            <FiSun className="h-5 w-5" />
          </div>
        </div>
      </section>

      {/* Main 2-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left Column */}
        <div className="flex flex-col gap-6">
          {/* Interactive Water Tracker */}
          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-6 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {lang === "bn" ? "পানি পান ট্র্যাকার" : "Water Intake Tracker"}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === "bn"
                    ? `ইফতার থেকে সেহরি পর্যন্ত লক্ষ্য: ${toBanglaDigits(waterGoal)} গ্লাস`
                    : `Goal between Iftar & Sehri: ${waterGoal} glasses`}
                </p>
              </div>
              <span className="rounded-full border border-brand-teal/30 bg-brand-teal/15 px-3 py-1 text-xs font-bold text-brand-teal">
                {lang === "bn" ? toBanglaDigits(waterPercent) : waterPercent}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-gold transition-all duration-300"
                style={{ width: `${waterPercent}%` }}
              />
            </div>

            {/* 10 Interactive Glass Pills */}
            <div className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: waterGoal }).map((_, i) => {
                const filled = i < glasses;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setWaterCount(i + 1 === glasses ? i : i + 1)}
                    aria-label={`Set water to ${i + 1} glasses`}
                    className={`flex h-11 items-center justify-center rounded-xl border transition-all ${
                      filled
                        ? "border-brand-teal/60 bg-brand-teal/20 text-brand-teal shadow-[0_0_12px_rgba(102,195,177,0.2)]"
                        : "border-white/10 bg-white/[0.03] text-slate-500 hover:border-brand-teal/30 hover:text-slate-300"
                    }`}
                  >
                    <FiDroplet className={`h-4 w-4 ${filled ? "fill-current" : ""}`} />
                  </button>
                );
              })}
            </div>

            {/* Stepper Controls */}
            <div className="mt-5 flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => adjust(-1)}
                aria-label="Decrease water"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition hover:border-brand-gold/40 hover:text-white active:scale-95"
              >
                <FiMinus className="h-4 w-4" />
              </button>
              <div className="min-w-[80px] text-center">
                <p className="font-display text-4xl font-bold tabular-nums text-white">
                  {lang === "bn" ? toBanglaDigits(glasses) : glasses}
                </p>
              </div>
              <button
                type="button"
                onClick={() => adjust(1)}
                aria-label="Increase water"
                className="btn-gold flex h-11 w-11 items-center justify-center rounded-full transition hover:scale-105 active:scale-95"
              >
                <FiPlus className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* BMI Calculator */}
          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-6 shadow-xl backdrop-blur">
            <h2 className="text-lg font-semibold text-white">
              {lang === "bn" ? "BMI ক্যালকুলেটর" : "BMI Calculator"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn"
                ? "আপনার উচ্চতা ও ওজন দিয়ে বডি মাস ইনডেক্স যাচাই করুন।"
                : "Check your Body Mass Index with height and weight."}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bmi-height" className="mb-1.5 block text-xs font-medium text-slate-300">
                  {lang === "bn" ? "উচ্চতা (সেমি)" : "Height (cm)"}
                </label>
                <input
                  id="bmi-height"
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  placeholder="170"
                  className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 px-3.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="bmi-weight" className="mb-1.5 block text-xs font-medium text-slate-300">
                  {lang === "bn" ? "ওজন (কেজি)" : "Weight (kg)"}
                </label>
                <input
                  id="bmi-weight"
                  type="number"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="70"
                  className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 px-3.5 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={calculateBMI}
              className="btn-gold mt-4 w-full rounded-xl py-3 text-xs font-bold uppercase tracking-[0.2em] transition hover:scale-[1.01] active:scale-95"
            >
              {lang === "bn" ? "হিসাব করুন" : "Calculate BMI"}
            </button>

            {bmi && (
              <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <span className="text-xs text-slate-300">
                  {lang === "bn" ? "আপনার BMI ফলাফল:" : "Your BMI Result:"}
                </span>
                <span className={`font-display text-xl font-bold ${getBMIColor(bmi)}`}>
                  {lang === "bn" ? toBanglaDigits(bmi) : bmi} • {getBMICategory(bmi)}
                </span>
              </div>
            )}
          </section>

          {/* Energy Level */}
          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-6 shadow-xl backdrop-blur">
            <h2 className="text-lg font-semibold text-white">
              {lang === "bn" ? "আজকের শক্তি লেভেল" : "Today's Energy Level"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn" ? "আজ আপনার শারীরিক অবস্থা কেমন অনুভব করছেন?" : "How are you feeling during your fast?"}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {(["low", "medium", "high"] as const).map((level) => {
                const active = energyLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => selectEnergy(level)}
                    className={`rounded-2xl border py-3 text-xs font-semibold transition ${
                      active
                        ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-brand-gold/40 hover:text-white"
                    }`}
                  >
                    {energyLabels[level]}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          {/* Meal Suggestions (Tabbed Sehri / Iftar) */}
          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-6 shadow-xl backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">
                {lang === "bn" ? "খাবার পরামর্শ" : "Meal Suggestions"}
              </h2>
              <div className="inline-flex rounded-xl border border-white/10 bg-brand-deep/85 p-1">
                <button
                  type="button"
                  onClick={() => setMealTab("sehri")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mealTab === "sehri"
                      ? "bg-brand-gold text-brand-deep shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <FiSunrise className="h-3.5 w-3.5" />
                  <span>{lang === "bn" ? "সেহরি" : "Sehri"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMealTab("iftar")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mealTab === "iftar"
                      ? "bg-brand-gold text-brand-deep shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  <FiSunset className="h-3.5 w-3.5" />
                  <span>{lang === "bn" ? "ইফতার" : "Iftar"}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-2.5">
              {mealSuggestions[mealTab].map((meal, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-100"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-brand-gold">
                    <FiCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>{meal}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Health Tips (Tabbed) */}
          <section className="flex-1 rounded-3xl border border-brand-gold/20 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/80 to-brand-deep/95 p-6 shadow-xl backdrop-blur">
            <div className="flex items-center gap-2">
              <FiHeart className="h-4 w-4 text-brand-teal" />
              <h2 className="text-lg font-semibold text-white">
                {lang === "bn" ? "স্বাস্থ্য টিপস" : "Health Tips"}
              </h2>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {(
                [
                  ["hydration", lang === "bn" ? "হাইড্রেশন" : "Hydration"],
                  ["energy", lang === "bn" ? "শক্তি" : "Energy"],
                  ["sleep", lang === "bn" ? "ঘুম" : "Sleep"],
                  ["digestion", lang === "bn" ? "হজম" : "Digestion"]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTipTab(key)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    tipTab === key
                      ? "border-brand-teal bg-brand-teal text-brand-deep"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-teal/40 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-2.5">
              {healthTips[tipTab].map((tip, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-brand-deep/65 p-3.5 text-sm leading-relaxed text-slate-200"
                >
                  <FiMoon className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
