"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  FiArrowLeft,
  FiCheck,
  FiClock,
  FiCompass,
  FiEye,
  FiEyeOff,
  FiHeart,
  FiLayers,
  FiLock,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiMessageSquare,
  FiRefreshCw,
  FiShield,
  FiTrash2,
  FiX,
  FiZap
} from "react-icons/fi";
import { useLang } from "../../../lib/i18n";

type AdminPlace = {
  id: string;
  name: string;
  category: "mosque" | "taraweeh" | "free_iftar" | "free_sehri" | "charity_event";
  lat: number;
  lon: number;
  address?: string | null;
  taraweeh_time?: string | null;
  iftar_note?: string | null;
  event_date?: string | null;
  distribution_time?: string | null;
  contact_phone?: string | null;
  status: "pending" | "approved" | "rejected";
  confirmations: number;
  reports?: number;
  created_at: string;
};

type AdminFeedback = {
  id: string;
  place_id?: string | null;
  flag_type: "green" | "red" | "thank_you";
  comment?: string | null;
  sender_name?: string | null;
  sender_area?: string | null;
  ameen_count?: number;
  created_at: string;
};

const SESSION_ADMIN_KEY = "rramadhan_admin_mod_key";

export default function NearbyAdminPage() {
  const { lang, setLang } = useLang();
  const [adminKey, setAdminKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [places, setPlaces] = useState<AdminPlace[]>([]);
  const [feedbacks, setFeedbacks] = useState<AdminFeedback[]>([]);
  const [autoApprove, setAutoApprove] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all" | "community">("pending");

  const loadDashboard = useCallback(async (key: string) => {
    setLoading(true);
    setAuthError("");
    try {
      const res = await fetch("/api/nearby/admin", {
        headers: { "x-admin-key": key }
      });

      if (res.status === 401) {
        setAuthenticated(false);
        setAuthError(lang === "bn" ? "ভুল অ্যাডমিন কী!" : "Invalid admin key.");
        sessionStorage.removeItem(SESSION_ADMIN_KEY);
        return;
      }

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setAuthError(data.error || "Failed to load admin dashboard.");
        return;
      }

      const data = (await res.json()) as {
        places: AdminPlace[];
        feedbacks?: AdminFeedback[];
        autoApprove: boolean;
      };
      setPlaces(data.places ?? []);
      setFeedbacks(data.feedbacks ?? []);
      setAutoApprove(Boolean(data.autoApprove));
      setAuthenticated(true);
      setAdminKey(key);
      sessionStorage.setItem(SESSION_ADMIN_KEY, key);
    } catch {
      setAuthError("Network error while connecting to admin API.");
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    const savedKey = sessionStorage.getItem(SESSION_ADMIN_KEY);
    if (savedKey) {
      void loadDashboard(savedKey);
    }
  }, [loadDashboard]);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    void loadDashboard(keyInput.trim());
  };

  const toggleAutoMode = async () => {
    const nextVal = !autoApprove;
    setAutoApprove(nextVal);
    const res = await fetch("/api/nearby/admin", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify({ autoApprove: nextVal })
    });
    if (!res.ok) {
      setAutoApprove(!nextVal);
    }
  };

  const updateStatus = async (id: string, status: "approved" | "rejected" | "pending") => {
    setBusyId(id);
    const res = await fetch("/api/nearby/admin", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify({ id, status })
    });
    if (res.ok) {
      setPlaces((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    }
    setBusyId(null);
  };

  const deletePlace = async (id: string) => {
    setBusyId(id);
    const res = await fetch("/api/nearby/admin", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify({ id })
    });
    if (res.ok) {
      setPlaces((prev) => prev.filter((p) => p.id !== id));
    }
    setBusyId(null);
  };

  const counts = useMemo(() => {
    return {
      pending: places.filter((p) => p.status === "pending").length,
      approved: places.filter((p) => p.status === "approved").length,
      rejected: places.filter((p) => p.status === "rejected").length,
      all: places.length
    };
  }, [places]);

  const filteredPlaces = useMemo(() => {
    if (filter === "all") return places;
    return places.filter((p) => p.status === filter);
  }, [places, filter]);

  if (!authenticated) {
    const deleteFeedback = async (feedbackId: string) => {
    setBusyId(feedbackId);
    const res = await fetch("/api/nearby/admin", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify({ feedbackId })
    });
    if (res.ok) {
      setFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
    }
    setBusyId(null);
  };

  return (
      <main className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-md flex-col items-center justify-center px-4 py-12">
        <div className="relative w-full overflow-hidden rounded-[2rem] border border-brand-gold/30 bg-gradient-to-br from-brand-emerald/65 via-brand-deep/90 to-brand-deep p-7 shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur-2xl sm:p-9">
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-gold/10 blur-3xl" />

          <div className="relative z-10 mb-6 flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-gold/40 bg-brand-gold/15 text-brand-gold shadow-[0_0_24px_rgba(252,211,77,0.18)]">
              <FiLock className="h-6 w-6" />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-brand-gold/80">
              {lang === "bn" ? "নিরাপদ প্রবেশ" : "Protected Area"}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">
              {lang === "bn" ? "অ্যাডমিন মডারেশন" : "Admin Moderation"}
            </h1>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-300">
              {lang === "bn"
                ? "মসজিদ, তারাবিহ ও ফ্রি ইফতার সাবমিশন এবং অটো মোড নিয়ন্ত্রণ করতে পাসওয়ার্ড দিন।"
                : "Enter your admin password to manage community submissions and Auto Mode."}
            </p>
          </div>

          <form onSubmit={handleLogin} className="relative z-10 flex flex-col gap-4">
            <div className="relative flex items-center">
              <input
                type={showKey ? "text" : "password"}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder={lang === "bn" ? "পাসওয়ার্ড লিখুন..." : "Enter admin password..."}
                className="h-12 w-full rounded-xl border border-white/15 bg-brand-deep/85 px-4 pr-11 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Hide password" : "Show password"}
                className="absolute right-3 rounded-lg p-1.5 text-slate-400 transition hover:text-white"
              >
                {showKey ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
              </button>
            </div>

            {authError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-gold w-full rounded-xl py-3.5 text-xs font-bold uppercase tracking-[0.2em] transition hover:scale-[1.01] active:scale-95 disabled:opacity-50"
            >
              {loading
                ? lang === "bn"
                  ? "যাচাই হচ্ছে..."
                  : "Checking..."
                : lang === "bn"
                  ? "ড্যাশবোর্ড খুলুন"
                  : "Unlock Dashboard"}
            </button>
          </form>

          <Link
            href="/nearby"
            className="relative z-10 mt-6 inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <FiArrowLeft className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "Nearby ম্যাপে ফিরে যান" : "Back to Nearby"}</span>
          </Link>
        </div>
      </main>
    );
  }

  const deleteFeedback = async (feedbackId: string) => {
    setBusyId(feedbackId);
    const res = await fetch("/api/nearby/admin", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify({ feedbackId })
    });
    if (res.ok) {
      setFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
    }
    setBusyId(null);
  };

  const placeTabs = [
    {
      key: "pending" as const,
      label: lang === "bn" ? "পেন্ডিং" : "Pending",
      count: counts.pending,
      icon: FiClock
    },
    {
      key: "approved" as const,
      label: lang === "bn" ? "অ্যাপ্রুভড" : "Approved",
      count: counts.approved,
      icon: FiCheck
    },
    {
      key: "rejected" as const,
      label: lang === "bn" ? "রিজেক্টেড" : "Rejected",
      count: counts.rejected,
      icon: FiX
    },
    {
      key: "all" as const,
      label: lang === "bn" ? "সব স্থান" : "All Places",
      count: counts.all,
      icon: FiLayers
    }
  ];

  const isCommunitySection = filter === "community";
  const sidebarSections = [
    {
      key: "iftar" as const,
      label: lang === "bn" ? "ফ্রি ইফতার" : "Free Iftar",
      count: counts.all,
      icon: FiHeart,
      active: !isCommunitySection,
      onSelect: () => {
        if (isCommunitySection) setFilter("pending");
      }
    },
    {
      key: "community" as const,
      label: lang === "bn" ? "কমিউনিটি" : "Community",
      count: feedbacks.length,
      icon: FiMessageSquare,
      active: isCommunitySection,
      onSelect: () => setFilter("community")
    }
  ];

  const activeNav = isCommunitySection
    ? {
        label: lang === "bn" ? "কমিউনিটি" : "Community",
        count: feedbacks.length
      }
    : (placeTabs.find((item) => item.key === filter) ?? placeTabs[0]);

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_ADMIN_KEY);
    setAuthenticated(false);
    setAdminKey("");
    setKeyInput("");
    setMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-brand-deep text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/10 bg-[#061511]/95 backdrop-blur-xl transition-transform duration-200 ease-out lg:translate-x-0 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Sidebar Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="relative h-8 w-8 overflow-hidden rounded-full border border-brand-gold/40 bg-brand-emerald/30">
              <Image
                src="/assets/ramadhan-logo-v2.png"
                alt="R-Ramadhan"
                fill
                sizes="32px"
                className="object-cover"
              />
            </div>
            <div>
              <p className="font-display text-sm font-bold leading-tight text-brand-gold">
                R-Ramadhan
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {lang === "bn" ? "অ্যাডমিন প্যানেল" : "Admin Dashboard"}
              </p>
            </div>
          </Link>

          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileSidebarOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 hover:text-white lg:hidden"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        {/* Sidebar Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {lang === "bn" ? "মডারেশন মেনু" : "Moderation"}
          </p>
          <nav aria-label="Admin sections" className="space-y-1.5">
            {sidebarSections.map((section) => {
              const Icon = section.icon;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => {
                    section.onSelect();
                    setMobileSidebarOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left text-xs font-semibold transition ${
                    section.active
                      ? "bg-brand-gold text-brand-deep shadow-lg shadow-brand-gold/15"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{section.label}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      section.active
                        ? "bg-brand-deep/15 text-brand-deep"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {section.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {lang === "bn" ? "দ্রুত লিংক" : "Quick Links"}
            </p>
            <div className="space-y-1">
              <Link
                href="/iftar"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-brand-gold"
              >
                <FiHeart className="h-4 w-4 text-brand-gold" />
                <span>{lang === "bn" ? "ইফতার হাব" : "Iftar Hub"}</span>
              </Link>
              <Link
                href="/nearby"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-brand-teal"
              >
                <FiMapPin className="h-4 w-4 text-brand-teal" />
                <span>{lang === "bn" ? "কাছাকাছি ম্যাপ" : "Nearby Map"}</span>
              </Link>
              <Link
                href="/"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                <FiCompass className="h-4 w-4 text-slate-400" />
                <span>{lang === "bn" ? "মেইন অ্যাপ" : "Main App"}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="shrink-0 border-t border-white/10 p-3 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <span className="text-[11px] font-medium text-slate-300">
              {lang === "bn" ? "অটো মোড" : "Auto Mode"}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                autoApprove
                  ? "bg-brand-teal/20 text-brand-teal"
                  : "bg-white/10 text-slate-300"
              }`}
            >
              {autoApprove ? "ON" : "OFF"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            <FiLogOut className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "লক করুন" : "Lock Dashboard"}</span>
          </button>
        </div>
      </aside>

      {/* Fixed Top Header */}
      <header className="fixed top-0 right-0 left-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-[#061511]/90 px-4 backdrop-blur-xl sm:px-6 lg:left-64">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileSidebarOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-gold/40 lg:hidden"
          >
            <FiMenu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-base font-bold text-white sm:text-lg">
                {lang === "bn" ? "মডারেশন ড্যাশবোর্ড" : "Moderation Dashboard"}
              </h1>
              <span className="hidden rounded-full border border-brand-gold/30 bg-brand-gold/10 px-2 py-0.5 text-[10px] font-semibold text-brand-gold sm:inline-flex">
                {activeNav.label} ({activeNav.count})
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400 sm:hidden">
              {activeNav.label} • {activeNav.count} {lang === "bn" ? "টি" : "items"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Language Switcher */}
          <div className="flex items-center rounded-full border border-white/15 bg-white/5 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`rounded-full px-2.5 py-1 transition ${
                lang === "en" ? "bg-brand-gold text-brand-deep" : "text-slate-300"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={`rounded-full px-2.5 py-1 transition ${
                lang === "bn" ? "bg-brand-gold text-brand-deep" : "text-slate-300"
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadDashboard(adminKey)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 sm:px-4"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{lang === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-screen pt-16 lg:pl-64">
        <div className="mx-auto max-w-6xl space-y-5 p-4 pb-16 sm:p-6 lg:p-8">
          {/* Mobile Quick Section Switcher */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            {sidebarSections.map((section) => {
              const Icon = section.icon;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={section.onSelect}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                    section.active
                      ? "border-brand-gold bg-brand-gold text-brand-deep"
                      : "border-white/10 bg-white/5 text-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{section.label}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      section.active ? "bg-brand-deep/15 text-brand-deep" : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {section.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Section-Specific KPIs & Controls */}
          {!isCommunitySection ? (
            <>
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setFilter("pending")}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-brand-gold/35"
                >
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "অপেক্ষমান (Pending)" : "Pending Review"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-brand-gold">
                    {counts.pending}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("approved")}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-brand-teal/35"
                >
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "অ্যাপ্রুভড স্থান" : "Approved Places"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-brand-teal">
                    {counts.approved}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setFilter("rejected")}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-rose-400/35"
                >
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "রিজেক্টেড" : "Rejected"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-rose-300">
                    {counts.rejected}
                  </p>
                </button>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "ফ্রি ইফতার মোড" : "Iftar Approval"}
                  </p>
                  <p
                    className={`mt-1 font-display text-2xl font-bold ${
                      autoApprove ? "text-brand-teal" : "text-slate-200"
                    }`}
                  >
                    {autoApprove ? "AUTO" : "MANUAL"}
                  </p>
                </div>
              </section>

              {/* Auto Mode Toggle Banner (Free Iftar Only) */}
              <section className="flex flex-col gap-4 rounded-3xl border border-brand-gold/30 bg-gradient-to-r from-brand-emerald/60 via-brand-deep/85 to-brand-deep p-5 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
                      autoApprove
                        ? "border-brand-teal/50 bg-brand-teal/20 text-brand-teal"
                        : "border-brand-gold/35 bg-brand-gold/15 text-brand-gold"
                    }`}
                  >
                    <FiZap className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-white sm:text-lg">
                        {lang === "bn" ? "ফ্রি ইফতার অটো মোড (Auto-Approve)" : "Free Iftar Auto Mode"}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          autoApprove
                            ? "bg-brand-teal/20 text-brand-teal"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {autoApprove ? "ON" : "OFF"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {autoApprove
                        ? lang === "bn"
                          ? "চালু আছে: কেউ নতুন ফ্রি ইফতার স্থান সাবমিট করলেই সরাসরি ম্যাপে দেখাবে।"
                          : "ON: New Free Iftar submissions are approved automatically and appear live."
                        : lang === "bn"
                          ? "বন্ধ আছে: নতুন সাবমিশনগুলো Pending-এ থাকবে, আপনি Approve করলে তবেই দেখাবে।"
                          : "OFF: New Free Iftar submissions wait in Pending until you approve them."}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={autoApprove}
                  onClick={toggleAutoMode}
                  className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full border px-1 transition ${
                    autoApprove
                      ? "border-brand-teal/60 bg-brand-teal/25"
                      : "border-white/15 bg-brand-deep/80"
                  }`}
                >
                  <span
                    className={`h-6 w-6 rounded-full transition ${
                      autoApprove ? "translate-x-8 bg-brand-teal" : "translate-x-0 bg-slate-400"
                    }`}
                  />
                </button>
              </section>
            </>
          ) : (
            <>
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "মোট কমিউনিটি পোস্ট" : "Total Posts"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {feedbacks.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "দোয়া ও থ্যাংক ইউ" : "Dua / Thank You"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-brand-gold">
                    {feedbacks.filter((f) => f.flag_type === "thank_you").length}
                  </p>
                </div>
                <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:col-span-1">
                  <p className="text-[11px] font-medium text-slate-400">
                    {lang === "bn" ? "রিপোর্ট / ডিসলাইক" : "Dislike Reports"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-rose-300">
                    {feedbacks.filter((f) => f.flag_type === "red").length}
                  </p>
                </div>
              </section>

              <section className="flex items-start gap-3.5 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
                  <FiMessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white sm:text-base">
                    {lang === "bn" ? "কমিউনিটি পোস্ট ও দোয়া মডারেশন" : "Community Posts & Dua Moderation"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {lang === "bn"
                      ? "এখানে ইউজারদের পাঠানো সব দোয়া, থ্যাংক ইউ নোট ও ভুল তথ্যের রিপোর্ট দেখাচ্ছে। কোনো অপ্রাসঙ্গিক বা স্প্যাম পোস্ট পেলে সাথে সাথে Delete করতে পারবেন।"
                      : "All user Duas, Thank You notes, and wrong-info reports appear here. Delete any spam or inappropriate posts directly."}
                  </p>
                </div>
              </section>
            </>
          )}

          {/* Free Iftar Sub-tabs */}
          {!isCommunitySection && (
            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
              {placeTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      isActive
                        ? "border-brand-gold bg-brand-gold text-brand-deep shadow-md shadow-brand-gold/15"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive ? "bg-brand-deep/15 text-brand-deep" : "bg-white/10 text-slate-300"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

      {/* Submissions List or Community Posts Moderation */}
      {filter === "community" ? (
        feedbacks.length > 0 ? (
          <div className="grid gap-3">
            {feedbacks.map((fb) => {
              const targetPlace = fb.place_id ? places.find((p) => p.id === fb.place_id) : null;
              return (
                <div
                  key={fb.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-brand-deep/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          fb.flag_type === "thank_you"
                            ? "bg-brand-gold/20 text-brand-gold"
                            : fb.flag_type === "green"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {fb.flag_type === "thank_you"
                          ? "Dua / Thank You"
                          : fb.flag_type === "green"
                            ? "Like Review"
                            : "Dislike Report"}
                      </span>
                      {(fb.sender_name || fb.sender_area) && (
                        <span className="text-xs font-medium text-slate-300">
                          {[fb.sender_name, fb.sender_area].filter(Boolean).join(" • ")}
                        </span>
                      )}
                      {targetPlace && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                          <FiMapPin className="h-3 w-3 shrink-0" />
                          <span>{targetPlace.name}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-white">{fb.comment || "(No text)"}</p>
                    <p className="text-[10px] text-slate-500">
                      {new Date(fb.created_at).toLocaleString()}
                      {fb.flag_type === "thank_you" ? ` • Ameen: ${fb.ameen_count ?? 0}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === fb.id}
                    onClick={() => deleteFeedback(fb.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/30 disabled:opacity-50"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                    <span>{lang === "bn" ? "ডিলিট করুন" : "Delete"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/40 p-10 text-center text-sm text-slate-400">
            {lang === "bn" ? "কোনো কমিউনিটি পোস্ট বা কমেন্ট নেই।" : "No community posts or comments."}
          </div>
        )
      ) : filteredPlaces.length > 0 ? (
        <div className="grid gap-4">
          {filteredPlaces.map((place) => (
            <div
              key={place.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-brand-deep/70 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-brand-gold/30 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-gold">
                    {place.category.replace("_", " ")}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      place.status === "approved"
                        ? "bg-brand-teal/20 text-brand-teal"
                        : place.status === "rejected"
                          ? "bg-red-500/20 text-red-300"
                          : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {place.status}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-white">{place.name}</h3>
                {place.address && <p className="text-xs text-slate-400">{place.address}</p>}
                {place.taraweeh_time && (
                  <p className="inline-flex items-center gap-1 text-xs text-brand-sand">
                    <FiClock className="h-3 w-3" /> Taraweeh: {place.taraweeh_time}
                  </p>
                )}
                {place.iftar_note && <p className="text-xs text-slate-300">{place.iftar_note}</p>}
                {(place.event_date || place.distribution_time || place.contact_phone) && (
                  <p className="text-[11px] text-emerald-300/90">
                    {[
                      place.event_date ? `Date: ${place.event_date}` : null,
                      place.distribution_time ? `Time: ${place.distribution_time}` : null,
                      place.contact_phone ? `Phone: ${place.contact_phone}` : null
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                )}
                <p className="text-[11px] tabular-nums text-slate-400">
                  {place.lat.toFixed(4)}, {place.lon.toFixed(4)} •{" "}
                  <span className="text-emerald-300">Green Flags: {place.confirmations}</span> •{" "}
                  <span className={(place.reports ?? 0) > 0 ? "font-semibold text-rose-300" : "text-slate-500"}>
                    Red Flags: {place.reports ?? 0}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {place.status !== "approved" && (
                  <button
                    type="button"
                    disabled={busyId === place.id}
                    onClick={() => updateStatus(place.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-xl border border-brand-teal/40 bg-brand-teal/15 px-3.5 py-2 text-xs font-semibold text-brand-teal hover:bg-brand-teal hover:text-brand-deep"
                  >
                    <FiCheck className="h-3.5 w-3.5" />
                    <span>{lang === "bn" ? "অ্যাপ্রুভ" : "Approve"}</span>
                  </button>
                )}

                {place.status !== "rejected" && (
                  <button
                    type="button"
                    disabled={busyId === place.id}
                    onClick={() => updateStatus(place.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                  >
                    <FiX className="h-3.5 w-3.5" />
                    <span>{lang === "bn" ? "রিজেক্ট" : "Reject"}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyId === place.id}
                  onClick={() => deletePlace(place.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25"
                >
                  <FiTrash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/40 p-10 text-center text-sm text-slate-400">
          {lang === "bn" ? "এই তালিকায় কোনো সাবমিশন নেই।" : "No submissions in this category."}
        </div>
      )}
        </div>
      </main>
    </div>
  );
}
