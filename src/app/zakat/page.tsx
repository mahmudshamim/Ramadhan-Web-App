"use client";

import { useMemo, useState } from "react";
import {
  FiActivity,
  FiBriefcase,
  FiCheck,
  FiCheckCircle,
  FiCopy,
  FiCreditCard,
  FiDollarSign,
  FiInfo,
  FiRotateCcw
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";

const GOLD_PRICE_PER_GRAM_BDT = 11000;
const SILVER_PRICE_PER_GRAM_BDT = 140;
const NISAB_GOLD_GRAMS = 87.48;
const NISAB_SILVER_GRAMS = 612.36;

export default function ZakatPage() {
  const { lang } = useLang();

  const [assets, setAssets] = useState({
    goldGrams: 0,
    silverGrams: 0,
    cashInHand: 0,
    cashInBank: 0,
    shares: 0,
    merchandise: 0,
    otherSavings: 0,
    moneyOwedToYou: 0
  });

  const [liabilities, setLiabilities] = useState({
    debts: 0,
    expenses: 0
  });

  const [prices, setPrices] = useState({
    gold: GOLD_PRICE_PER_GRAM_BDT,
    silver: SILVER_PRICE_PER_GRAM_BDT
  });

  const [nisabType, setNisabType] = useState<"silver" | "gold">("silver");
  const [activeTab, setActiveTab] = useState<"assets" | "liabilities" | "settings">("assets");
  const [copied, setCopied] = useState(false);

  const calculations = useMemo(() => {
    const goldValue = assets.goldGrams * prices.gold;
    const silverValue = assets.silverGrams * prices.silver;
    const cashValue =
      assets.cashInHand + assets.cashInBank + assets.otherSavings + assets.moneyOwedToYou;
    const businessValue = assets.shares + assets.merchandise;

    const totalGross = goldValue + silverValue + cashValue + businessValue;
    const totalLiabilities = liabilities.debts + liabilities.expenses;
    const netAssets = Math.max(0, totalGross - totalLiabilities);

    const silverNisab = NISAB_SILVER_GRAMS * prices.silver;
    const goldNisab = NISAB_GOLD_GRAMS * prices.gold;
    const nisabThreshold = nisabType === "silver" ? silverNisab : goldNisab;
    const isEligible = netAssets >= nisabThreshold && netAssets > 0;
    const zakatDue = isEligible ? netAssets * 0.025 : 0;

    return {
      goldValue,
      silverValue,
      cashValue,
      businessValue,
      totalGross,
      totalLiabilities,
      netAssets,
      nisabThreshold,
      silverNisab,
      goldNisab,
      isEligible,
      zakatDue
    };
  }, [assets, liabilities, prices, nisabType]);

  const handleAssetChange =
    (field: keyof typeof assets) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setAssets({ ...assets, [field]: Math.max(0, Number(e.target.value) || 0) });
    };

  const handleLiabilityChange =
    (field: keyof typeof liabilities) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setLiabilities({ ...liabilities, [field]: Math.max(0, Number(e.target.value) || 0) });
    };

  const resetAll = () => {
    setAssets({
      goldGrams: 0,
      silverGrams: 0,
      cashInHand: 0,
      cashInBank: 0,
      shares: 0,
      merchandise: 0,
      otherSavings: 0,
      moneyOwedToYou: 0
    });
    setLiabilities({ debts: 0, expenses: 0 });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-US", {
      style: "currency",
      currency: "BDT",
      maximumFractionDigits: 0
    }).format(amount);
  };

  const copySummary = async () => {
    const lines = [
      lang === "bn" ? "R-Ramadhan যাকাত হিসাব" : "R-Ramadhan Zakat Summary",
      `${lang === "bn" ? "মোট সম্পদ" : "Total Assets"}: ${formatCurrency(calculations.totalGross)}`,
      `${lang === "bn" ? "মোট দায়" : "Total Liabilities"}: -${formatCurrency(calculations.totalLiabilities)}`,
      `${lang === "bn" ? "নিট সম্পদ" : "Net Assets"}: ${formatCurrency(calculations.netAssets)}`,
      `${lang === "bn" ? "নিসাব সীমা" : "Nisab Threshold"}: ${formatCurrency(calculations.nisabThreshold)}`,
      `${lang === "bn" ? "প্রদেয় যাকাত (২.৫%)" : "Zakat Payable (2.5%)"}: ${formatCurrency(calculations.zakatDue)}`
    ].join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 px-3.5 text-sm font-semibold tabular-nums text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none";

  const hasAnyInput = calculations.totalGross > 0 || calculations.totalLiabilities > 0;
  const nisabProgress =
    calculations.nisabThreshold > 0
      ? Math.min(100, Math.round((calculations.netAssets / calculations.nisabThreshold) * 100))
      : 0;

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
            {lang === "bn" ? "যাকাত আল-মাল • ২.৫%" : "Zakat Al-Mal • 2.5%"}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {lang === "bn" ? "যাকাত ক্যালকুলেটর" : "Zakat Calculator"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300 sm:text-base">
            {lang === "bn"
              ? "আপনার মোট সম্পদ ও স্বল্পমেয়াদী দায়ের হিসাব করে নিসাব অনুযায়ী সঠিক যাকাত নির্ণয় করুন।"
              : "Calculate your exact 2.5% Zakat liability based on your net zakatable assets and current Nisab."}
          </p>
        </div>

        {hasAnyInput && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-brand-gold/40 hover:text-white"
          >
            <FiRotateCcw className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "রিসেট করুন" : "Reset all"}</span>
          </button>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        {/* Left Column: Input Tabs */}
        <div className="flex flex-col gap-5">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-brand-deep/75 p-1.5 backdrop-blur">
            {(
              [
                ["assets", lang === "bn" ? "সম্পদ" : "Assets"],
                ["liabilities", lang === "bn" ? "দায়" : "Liabilities"],
                ["settings", lang === "bn" ? "দর ও নিসাব" : "Rates & Nisab"]
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  activeTab === tabKey
                    ? "bg-brand-gold text-brand-deep shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <section className="rounded-3xl border border-brand-gold/20 bg-brand-deep/65 p-5 shadow-xl backdrop-blur sm:p-7">
            {activeTab === "assets" && (
              <div className="flex flex-col gap-6">
                {/* Gold & Silver */}
                <div>
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold">
                      <FiBriefcase className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-semibold text-white">
                      {lang === "bn" ? "স্বর্ণ ও রৌপ্য" : "Gold & Silver"}
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="flex items-center justify-between text-xs text-slate-300">
                        <span>{lang === "bn" ? "স্বর্ণ (গ্রাম)" : "Gold (grams)"}</span>
                        {assets.goldGrams > 0 && (
                          <span className="text-[11px] font-semibold text-brand-sand">
                            {formatCurrency(calculations.goldValue)}
                          </span>
                        )}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.goldGrams || ""}
                        onChange={handleAssetChange("goldGrams")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="flex items-center justify-between text-xs text-slate-300">
                        <span>{lang === "bn" ? "রৌপ্য (গ্রাম)" : "Silver (grams)"}</span>
                        {assets.silverGrams > 0 && (
                          <span className="text-[11px] font-semibold text-brand-sand">
                            {formatCurrency(calculations.silverValue)}
                          </span>
                        )}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.silverGrams || ""}
                        onChange={handleAssetChange("silverGrams")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                  </div>
                </div>

                <hr className="border-white/10" />

                {/* Cash & Savings */}
                <div>
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal">
                      <FiDollarSign className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-semibold text-white">
                      {lang === "bn" ? "নগদ অর্থ ও সঞ্চয়" : "Cash & Savings"}
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "হাতে নগদ টাকা" : "Cash in Hand"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.cashInHand || ""}
                        onChange={handleAssetChange("cashInHand")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "ব্যাংক ব্যালেন্স" : "Cash in Bank"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.cashInBank || ""}
                        onChange={handleAssetChange("cashInBank")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "অন্যান্য সঞ্চয়" : "Other Savings"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.otherSavings || ""}
                        onChange={handleAssetChange("otherSavings")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "পাওনা টাকা" : "Money Owed to You"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.moneyOwedToYou || ""}
                        onChange={handleAssetChange("moneyOwedToYou")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                  </div>
                </div>

                <hr className="border-white/10" />

                {/* Business & Investments */}
                <div>
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold">
                      <FiActivity className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-semibold text-white">
                      {lang === "bn" ? "ব্যবসায়িক ও বিনিয়োগ সম্পদ" : "Business & Investments"}
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "শেয়ার / স্টক" : "Shares / Stocks"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.shares || ""}
                        onChange={handleAssetChange("shares")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs text-slate-300">
                        {lang === "bn" ? "ব্যবসায়িক পণ্য" : "Business Merchandise"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={assets.merchandise || ""}
                        onChange={handleAssetChange("merchandise")}
                        className={inputClass}
                        placeholder="0"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "liabilities" && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                    <FiCreditCard className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      {lang === "bn" ? "ঋণ ও তাৎক্ষণিক দায়" : "Debts & Liabilities"}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {lang === "bn"
                        ? "শুধুমাত্র সেই ঋণগুলো যোগ করুন যা অবিলম্বে পরিশোধযোগ্য।"
                        : "Include only short-term debts and immediate expenses due."}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-300">
                      {lang === "bn" ? "পরিশোধযোগ্য ঋণ" : "Short-Term Debts"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={liabilities.debts || ""}
                      onChange={handleLiabilityChange("debts")}
                      className={inputClass}
                      placeholder="0"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-300">
                      {lang === "bn" ? "তাৎক্ষণিক বকেয়া খরচ" : "Immediate Expenses"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={liabilities.expenses || ""}
                      onChange={handleLiabilityChange("expenses")}
                      className={inputClass}
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeTab === "settings" && (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {lang === "bn" ? "বাজার দর ও নিসাব মানদণ্ড" : "Market Rates & Nisab Standard"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {lang === "bn"
                      ? "সঠিক হিসাবের জন্য বর্তমান স্বর্ণ ও রৌপ্যের প্রতি গ্রামের দর আপডেট করুন।"
                      : "Adjust current per-gram rates in BDT and choose your Nisab threshold."}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-300">
                      {lang === "bn" ? "স্বর্ণের দাম (প্রতি গ্রাম BDT)" : "Gold Price (BDT / gram)"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={prices.gold}
                      onChange={(e) =>
                        setPrices({ ...prices, gold: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs text-slate-300">
                      {lang === "bn" ? "রৌপ্যের দাম (প্রতি গ্রাম BDT)" : "Silver Price (BDT / gram)"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={prices.silver}
                      onChange={(e) =>
                        setPrices({ ...prices, silver: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className={inputClass}
                    />
                  </label>
                </div>

                {/* Nisab Standard Toggle */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-slate-300">
                    {lang === "bn" ? "নিসাব মানদণ্ড নির্বাচন করুন" : "Nisab Threshold Standard"}
                  </span>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setNisabType("silver")}
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition ${
                        nisabType === "silver"
                          ? "border-brand-gold bg-brand-gold/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-brand-gold/35"
                      }`}
                    >
                      <span className="text-xs font-bold text-brand-gold">
                        {lang === "bn" ? "রৌপ্য নিসাব (৬১২.৩৬ গ্রাম)" : "Silver Nisab (612.36g)"}
                      </span>
                      <span className="text-sm font-semibold">
                        {formatCurrency(calculations.silverNisab)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNisabType("gold")}
                      className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition ${
                        nisabType === "gold"
                          ? "border-brand-gold bg-brand-gold/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-brand-gold/35"
                      }`}
                    >
                      <span className="text-xs font-bold text-brand-gold">
                        {lang === "bn" ? "স্বর্ণ নিসাব (৮৭.৪৮ গ্রাম)" : "Gold Nisab (87.48g)"}
                      </span>
                      <span className="text-sm font-semibold">
                        {formatCurrency(calculations.goldNisab)}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 rounded-2xl border border-brand-gold/25 bg-brand-gold/10 p-4 text-xs leading-relaxed text-brand-sand">
                  <FiInfo className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                  <p>
                    {lang === "bn"
                      ? "নগদ অর্থ, স্বর্ণ, রৌপ্য ও ব্যবসায়িক সম্পদ মিশ্রিত থাকলে দরিদ্রদের কল্যাণে রৌপ্য নিসাব (৬১২.৩৬ গ্রাম) অনুসরণ করা উত্তম।"
                      : "For mixed wealth (cash + gold/silver), scholars commonly recommend the Silver Nisab (612.36g) as it benefits more recipients."}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Calculation Summary */}
        <aside className="rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-brand-emerald/55 via-brand-deep/90 to-brand-deep p-6 shadow-2xl backdrop-blur-xl lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h3 className="text-base font-semibold text-white">
              {lang === "bn" ? "হিসাবের সারাংশ" : "Calculation Summary"}
            </h3>
            <button
              type="button"
              onClick={copySummary}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                copied
                  ? "border-brand-teal/50 bg-brand-teal/15 text-brand-teal"
                  : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-white"
              }`}
            >
              {copied ? <FiCheck className="h-3.5 w-3.5" /> : <FiCopy className="h-3.5 w-3.5" />}
              <span>{copied ? (lang === "bn" ? "কপি হয়েছে" : "Copied") : lang === "bn" ? "রিপোর্ট কপি" : "Copy"}</span>
            </button>
          </div>

          <div className="my-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">{lang === "bn" ? "মোট সম্পদ" : "Total Assets"}</span>
              <span className="font-semibold tabular-nums text-white">
                {formatCurrency(calculations.totalGross)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{lang === "bn" ? "মোট দায়" : "Total Liabilities"}</span>
              <span className="font-semibold tabular-nums text-red-400">
                -{formatCurrency(calculations.totalLiabilities)}
              </span>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-3 text-base font-semibold">
              <span className="text-brand-teal">{lang === "bn" ? "নিট সম্পদ" : "Net Assets"}</span>
              <span className="tabular-nums text-brand-teal">
                {formatCurrency(calculations.netAssets)}
              </span>
            </div>
          </div>

          {/* Nisab Progress */}
          <div className="mb-6 rounded-2xl border border-white/10 bg-brand-deep/75 p-4">
            <div className="mb-2 flex justify-between text-xs">
              <span className="text-slate-400">{lang === "bn" ? "নিসাব সীমা" : "Nisab Threshold"}</span>
              <span className="font-semibold tabular-nums text-brand-sand">
                {formatCurrency(calculations.nisabThreshold)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  calculations.isEligible
                    ? "bg-gradient-to-r from-brand-teal to-brand-gold"
                    : "bg-slate-500"
                }`}
                style={{ width: `${nisabProgress}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold">
              {calculations.isEligible ? (
                <>
                  <FiCheckCircle className="h-3.5 w-3.5 text-brand-teal" />
                  <span className="text-brand-teal">
                    {lang === "bn" ? "আপনার উপর যাকাত ফরজ হয়েছে" : "Eligible — Zakat is Due"}
                  </span>
                </>
              ) : (
                <span className="text-slate-400">
                  {lang === "bn" ? "নিসাব সীমার নিচে (যাকাত ফরজ নয়)" : "Below Nisab Threshold"}
                </span>
              )}
            </div>
          </div>

          {/* Total Payable */}
          <div className="rounded-2xl border border-brand-gold/25 bg-brand-gold/10 p-5 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-sand">
              {lang === "bn" ? "প্রদেয় যাকাত (২.৫%)" : "Total Zakat Payable (2.5%)"}
            </p>
            <p className="mt-1.5 font-display text-4xl font-bold tabular-nums text-brand-gold">
              {formatCurrency(calculations.zakatDue)}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
