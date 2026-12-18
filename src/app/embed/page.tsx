"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FiClock, FiMapPin, FiMoon, FiSunrise } from "react-icons/fi";
import { formatTo12Hour, toLocalDateTime } from "../../lib/prayerTime";
import { toBanglaDigits } from "../../lib/i18n-utils";

type WidgetPayload = {
  district: { name: string; bnName: string };
  date: { gregorian: string; ramadanDay: number | null };
  timings: { sehriEnd: string; fajr: string; iftar: string };
  nextEvent: { label: string; labelBn: string };
  source: string;
};

function EmbedContent() {
  const searchParams = useSearchParams();
  const districtParam = searchParams.get("district") || "Dhaka";
  const langParam = searchParams.get("lang") === "bn" ? "bn" : "en";
  const [data, setData] = useState<WidgetPayload | null>(null);
  const [countdown, setCountdown] = useState("00:00:00");

  useEffect(() => {
    fetch(`/api/widget/today?district=${encodeURIComponent(districtParam)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: WidgetPayload | null) => {
        if (json) setData(json);
      })
      .catch(() => {});
  }, [districtParam]);

  useEffect(() => {
    if (!data) return;
    const tick = () => {
      const now = new Date();
      const sehriDt = toLocalDateTime(now, data.timings.sehriEnd);
      const iftarDt = toLocalDateTime(now, data.timings.iftar);
      let target = iftarDt;
      if (now < sehriDt) target = sehriDt;
      else if (now >= iftarDt) target = new Date(sehriDt.getTime() + 86400000);
      const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const s = String(diffSec % 60).padStart(2, "0");
      setCountdown(`${h}:${m}:${s}`);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [data]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#071B1B] p-3 text-white">
      <div className="w-full max-w-sm rounded-3xl border border-brand-gold/35 bg-gradient-to-br from-[#0B2B2B] to-[#051313] p-5 shadow-xl">
        <div className="flex items-center justify-between text-xs font-semibold text-brand-gold">
          <span className="inline-flex items-center gap-1.5">
            <FiMapPin className="h-3.5 w-3.5" />
            {data
              ? langParam === "bn"
                ? `${data.district.bnName} জেলা`
                : `${data.district.name} District`
              : districtParam}
          </span>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-slate-400 hover:text-brand-gold"
          >
            R-Ramadhan
          </a>
        </div>

        <div className="my-4 text-center">
          <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-slate-300">
            <FiClock className="h-3 w-3 text-brand-gold" />
            <span>
              {data
                ? langParam === "bn"
                  ? `${data.nextEvent.labelBn} বাকি`
                  : `${data.nextEvent.label} In`
                : "..."}
            </span>
          </p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-white">
            {langParam === "bn" ? toBanglaDigits(countdown) : countdown}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-white/5 p-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <FiSunrise className="h-3 w-3 text-brand-gold" />
              {langParam === "bn" ? "সাহরী" : "Sehri"}
            </p>
            <p className="mt-0.5 text-xs font-bold">
              {data ? formatTo12Hour(data.timings.sehriEnd, langParam) : "--:--"}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
              <FiSunrise className="h-3 w-3 text-brand-teal" />
              {langParam === "bn" ? "ফজর" : "Fajr"}
            </p>
            <p className="mt-0.5 text-xs font-bold">
              {data ? formatTo12Hour(data.timings.fajr, langParam) : "--:--"}
            </p>
          </div>
          <div className="rounded-xl border border-brand-gold/30 bg-brand-gold/10 p-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-brand-gold">
              <FiMoon className="h-3 w-3" />
              {langParam === "bn" ? "ইফতার" : "Iftar"}
            </p>
            <p className="mt-0.5 text-xs font-bold text-brand-gold">
              {data ? formatTo12Hour(data.timings.iftar, langParam) : "--:--"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EmbedPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#071B1B]" />}>
      <EmbedContent />
    </Suspense>
  );
}
