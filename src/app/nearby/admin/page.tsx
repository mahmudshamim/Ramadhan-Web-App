"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  FiArrowLeft,
  FiCheck,
  FiClock,
  FiEye,
  FiEyeOff,
  FiLock,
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

const SESSION_ADMIN_KEY = "rramadhan_admin_mod_key";

export default function NearbyAdminPage() {
  const { lang } = useLang();
  const [adminKey, setAdminKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");

  const [places, setPlaces] = useState<AdminPlace[]>([]);
  const [autoApprove, setAutoApprove] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");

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

      const data = (await res.json()) as { places: AdminPlace[]; autoApprove: boolean };
      setPlaces(data.places ?? []);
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

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/nearby"
            className="mb-2 inline-flex items-center gap-1.5 text-xs text-brand-sand hover:text-white"
          >
            <FiArrowLeft className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "Nearby ম্যাপে ফিরুন" : "Back to Nearby"}</span>
          </Link>
          <h1 className="flex items-center gap-2.5 font-display text-3xl font-bold text-white">
            <FiShield className="h-7 w-7 text-brand-gold" />
            <span>{lang === "bn" ? "কমিউনিটি মডারেশন ড্যাশবোর্ড" : "Moderation Dashboard"}</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard(adminKey)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 hover:border-brand-gold/40"
        >
          <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{lang === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
        </button>
      </header>

      {/* Auto Mode Toggle Banner */}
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
                {lang === "bn" ? "অটো মোড (Auto-Approve)" : "Auto Mode (Auto-Approve)"}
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
                  ? "চালু আছে: কেউ নতুন স্থান সাবমিট করলেই কোনো অপেক্ষা ছাড়া সরাসরি ম্যাপে দেখাবে।"
                  : "ON: New user submissions are approved automatically and appear immediately on /nearby."
                : lang === "bn"
                  ? "বন্ধ আছে: নতুন সাবমিশনগুলো Pending-এ থাকবে, আপনি Approve করলে তবেই ম্যাপে দেখাবে।"
                  : "OFF: New submissions wait in Pending until you manually approve them."}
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pending", lang === "bn" ? "পেন্ডিং" : "Pending", counts.pending],
            ["approved", lang === "bn" ? "অ্যাপ্রুভড" : "Approved", counts.approved],
            ["rejected", lang === "bn" ? "রিজেক্টেড" : "Rejected", counts.rejected],
            ["all", lang === "bn" ? "সব" : "All", counts.all]
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              filter === key
                ? "border-brand-gold bg-brand-gold text-brand-deep"
                : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {/* Submissions List */}
      {filteredPlaces.length > 0 ? (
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
    </main>
  );
}
