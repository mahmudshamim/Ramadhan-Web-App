"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiBookOpen, FiClock, FiMoon, FiSun } from "react-icons/fi";
import { useLang } from "../lib/i18n";
import { toBanglaDigits } from "../lib/i18n-utils";

export type WatchFaceId = "minimal-analog" | "stacked-digital" | "roman-classic" | "smart-watch";

const WATCH_FACES: { id: WatchFaceId; labelEn: string; labelBn: string }[] = [
  { id: "minimal-analog", labelEn: "Analog", labelBn: "অ্যানালগ" },
  { id: "stacked-digital", labelEn: "Stacked", labelBn: "স্ট্যাকড" },
  { id: "roman-classic", labelEn: "Roman", labelBn: "রোমান" },
  { id: "smart-watch", labelEn: "Smart", labelBn: "স্মার্ট" }
];

const WATCH_FACE_STORAGE_KEY = "rramadhan_watch_face_v1";

type WatchFacesWidgetProps = {
  countdownLabel?: string;
  countdownValue?: string;
  compact?: boolean;
  micro?: boolean;
};

export default function WatchFacesWidget({
  countdownLabel,
  countdownValue,
  compact = false,
  micro = false
}: WatchFacesWidgetProps) {
  const { lang } = useLang();
  const [now, setNow] = useState<Date | null>(null);
  const [face, setFace] = useState<WatchFaceId>("minimal-analog");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(WATCH_FACE_STORAGE_KEY) as WatchFaceId | null;
      if (saved && WATCH_FACES.some((f) => f.id === saved)) {
        setFace(saved);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const selectFace = (next: WatchFaceId) => {
    setFace(next);
    try {
      localStorage.setItem(WATCH_FACE_STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };

  const cycleFace = () => {
    const idx = WATCH_FACES.findIndex((f) => f.id === face);
    selectFace(WATCH_FACES[(idx + 1) % WATCH_FACES.length].id);
  };

  const hours24 = now ? now.getHours() : 0;
  const hours12 = hours24 % 12 || 12;
  const minutes = now ? now.getMinutes() : 0;
  const seconds = now ? now.getSeconds() : 0;

  const hhStr = now ? String(hours12).padStart(2, "0") : "--";
  const hh24Str = now ? String(hours24).padStart(2, "0") : "--";
  const mmStr = now ? String(minutes).padStart(2, "0") : "--";

  const displayHh = now && lang === "bn" ? toBanglaDigits(hhStr) : hhStr;
  const displayHh24 = now && lang === "bn" ? toBanglaDigits(hh24Str) : hh24Str;
  const displayMm = now && lang === "bn" ? toBanglaDigits(mmStr) : mmStr;

  const weekdayShort = now
    ? now.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()
    : "---";
  const weekdayLong = now
    ? now.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase()
    : "-----";
  const dateMonthShort = now
    ? now.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase()
    : "--- --";
  const dayNum = now ? String(now.getDate()).padStart(2, "0") : "--";
  const monthUpper = now
    ? now.toLocaleDateString("en-US", { month: "short" }).toUpperCase()
    : "---";

  const secDeg = now ? seconds * 6 : 0;
  const minDeg = now ? minutes * 6 + seconds * 0.1 : 0;
  const hourDeg = now ? (hours24 % 12) * 30 + minutes * 0.5 : 0;

  const renderDial = (isMicro: boolean) => {
    const boxSize = isMicro ? "h-24 w-24 rounded-[1.5rem] sm:h-32 sm:w-32 sm:rounded-[1.85rem]" : compact ? "h-44 w-44 rounded-[2rem]" : "h-48 w-48 rounded-[2rem]";

    if (face === "minimal-analog") {
      return (
        <div
          className={`relative flex shrink-0 items-center justify-center border border-brand-gold/35 bg-gradient-to-br from-[#0e322e] via-[#071c1a] to-[#04100f] text-white shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.16)] ${
            isMicro ? `${boxSize} p-1.5` : `${boxSize} p-3`
          }`}
        >
          <div className="relative flex h-full w-full items-center justify-center rounded-full border border-brand-gold/20 bg-[#051413]/90 shadow-[inset_0_2px_8px_rgba(0,0,0,0.5)]">
            <span className={`absolute top-1 ${isMicro ? "h-1" : "h-2"} w-0.5 rounded-full bg-brand-gold/80`} />
            <span className={`absolute bottom-1 ${isMicro ? "h-1" : "h-2"} w-0.5 rounded-full bg-brand-gold/80`} />
            <span className={`absolute left-1 ${isMicro ? "w-1" : "w-2"} h-0.5 rounded-full bg-brand-gold/80`} />
            <span className={`absolute right-1 ${isMicro ? "w-1" : "w-2"} h-0.5 rounded-full bg-brand-gold/80`} />

            {!isMicro && (
              <>
                <div className="absolute right-5 top-5 text-right leading-none">
                  <p className="font-mono text-sm font-extrabold text-brand-gold">{displayHh24}</p>
                  <p className="font-mono text-sm font-light text-brand-teal">{displayMm}</p>
                </div>
                <span className="absolute bottom-5 text-[8px] font-bold tracking-[0.2em] text-brand-sand/85">
                  {weekdayLong}
                </span>
              </>
            )}

            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-5 w-1 sm:h-7" : "h-10 w-1.5"} -translate-x-1/2 origin-bottom rounded-full bg-white`}
              style={{ transform: `translateX(-50%) rotate(${hourDeg}deg)` }}
            />
            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-7 w-0.5 sm:h-10 sm:w-1" : "h-14 w-1"} -translate-x-1/2 origin-bottom rounded-full bg-brand-teal`}
              style={{ transform: `translateX(-50%) rotate(${minDeg}deg)` }}
            />
            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-8 w-px sm:h-11 sm:w-0.5" : "h-16 w-0.5"} -translate-x-1/2 origin-bottom rounded-full bg-brand-gold`}
              style={{ transform: `translateX(-50%) rotate(${secDeg}deg)` }}
            />
            <span className={`z-10 ${isMicro ? "h-2 w-2 sm:h-2.5 sm:w-2.5" : "h-3 w-3"} rounded-full bg-brand-gold ring-1 ring-brand-deep`} />
          </div>
        </div>
      );
    }

    if (face === "stacked-digital") {
      return (
        <div
          className={`relative flex shrink-0 items-center justify-between border border-brand-gold/35 bg-gradient-to-br from-[#0e322e] via-[#071c1a] to-[#04100f] text-white shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.16)] ${
            isMicro ? `${boxSize} flex-col justify-center px-1.5 py-1` : `${boxSize} px-5 py-4`
          }`}
        >
          <div className={`flex flex-col justify-center ${isMicro ? "items-center leading-[0.9]" : "leading-[0.88]"}`}>
            <span className={`font-mono font-black tracking-tighter text-brand-gold ${isMicro ? "text-3xl sm:text-4xl" : "text-6xl"}`}>
              {displayHh24}
            </span>
            <span className={`font-mono font-black tracking-tighter text-brand-teal ${isMicro ? "text-3xl sm:text-4xl" : "mt-1 text-6xl"}`}>
              {displayMm}
            </span>
          </div>

          {!isMicro && (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              <span className="rotate-180 rounded-full border border-brand-gold/30 bg-brand-gold/15 px-2 py-0.5 text-[7px] font-bold tracking-[0.18em] text-brand-gold [writing-mode:vertical-rl]">
                {weekdayLong}
              </span>
              <span className="rotate-180 text-xs font-extrabold tracking-widest text-brand-sand [writing-mode:vertical-rl]">
                {dayNum}, {monthUpper}
              </span>
            </div>
          )}
        </div>
      );
    }

    if (face === "roman-classic") {
      return (
        <div
          className={`relative flex shrink-0 items-center justify-center border border-brand-gold/35 bg-gradient-to-br from-[#0e322e] via-[#071c1a] to-[#04100f] text-white shadow-[0_12px_28px_rgba(0,0,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.16)] ${
            isMicro ? `${boxSize} p-1.5` : `${boxSize} p-3`
          }`}
        >
          <div className="relative flex h-full w-full items-center justify-center rounded-full border border-brand-gold/25 bg-[#051413]/95 shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]">
            <span className={`absolute top-1 font-extrabold text-brand-gold ${isMicro ? "text-[7px]" : "top-2.5 text-xs tracking-wider"}`}>
              XII
            </span>
            <span className={`absolute bottom-1 font-extrabold text-brand-gold ${isMicro ? "text-[7px]" : "bottom-2.5 text-xs tracking-wider"}`}>
              VI
            </span>
            <span className={`absolute left-1 font-extrabold text-brand-gold ${isMicro ? "text-[7px]" : "left-3 text-xs tracking-wider"}`}>
              IX
            </span>
            <span className={`absolute right-1 font-extrabold text-brand-gold ${isMicro ? "text-[7px]" : "right-3 text-xs tracking-wider"}`}>
              III
            </span>

            {!isMicro && (
              <span className="select-none font-mono text-3xl font-black text-white/10">
                {displayMm}
              </span>
            )}

            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-5 w-1 sm:h-7" : "h-10 w-1.5"} -translate-x-1/2 origin-bottom rounded-full bg-white`}
              style={{ transform: `translateX(-50%) rotate(${hourDeg}deg)` }}
            />
            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-7 w-0.5 sm:h-10 sm:w-1" : "h-14 w-1"} -translate-x-1/2 origin-bottom rounded-full bg-brand-teal`}
              style={{ transform: `translateX(-50%) rotate(${minDeg}deg)` }}
            />
            <div
              className={`absolute bottom-1/2 left-1/2 ${isMicro ? "h-8 w-px sm:h-11 sm:w-0.5" : "h-16 w-0.5"} -translate-x-1/2 origin-bottom rounded-full bg-brand-gold`}
              style={{ transform: `translateX(-50%) rotate(${secDeg}deg)` }}
            />
            <span className={`z-10 ${isMicro ? "h-2 w-2 sm:h-2.5 sm:w-2.5" : "h-2.5 w-2.5"} rounded-full bg-brand-gold ring-1 ring-brand-deep`} />
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative flex shrink-0 flex-col items-center justify-between border border-brand-gold/40 bg-gradient-to-b from-[#0e322e] via-[#061816] to-[#030d0c] text-white shadow-[0_12px_28px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.2)] ${
          isMicro ? `${boxSize} justify-center gap-0.5 px-1 py-1` : `${boxSize} px-3.5 py-3`
        }`}
      >
        <p className={`font-bold uppercase tracking-wider text-brand-gold ${isMicro ? "text-[9px]" : "text-[10px] tracking-[0.18em]"}`}>
          {isMicro ? `${weekdayShort} • ${dayNum}` : `${weekdayShort}, ${dateMonthShort}`}
        </p>

        <div className={`flex items-center justify-center font-display font-light tracking-tight text-white ${isMicro ? "text-2xl sm:text-3xl" : "text-5xl"}`}>
          <span>{displayHh}</span>
          <span className="mx-0.5 animate-pulse text-brand-gold">:</span>
          <span>{displayMm}</span>
        </div>

        {!isMicro && (
          <div className="grid w-full grid-cols-3 gap-2">
            <Link
              href="/iftar"
              title="Iftar Hub"
              className="flex h-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-brand-gold transition hover:bg-brand-gold hover:text-brand-deep"
            >
              <FiMoon className="h-4 w-4" />
            </Link>
            <Link
              href="/tasbih"
              title="Tasbih"
              className="flex h-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-brand-teal transition hover:bg-brand-teal hover:text-brand-deep"
            >
              <FiSun className="h-4 w-4" />
            </Link>
            <Link
              href="/quran"
              title="Quran"
              className="flex h-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-200 transition hover:bg-white hover:text-brand-deep"
            >
              <FiBookOpen className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    );
  };

  if (micro) {
    const activeLabel = WATCH_FACES.find((f) => f.id === face);
    return (
      <button
        type="button"
        onClick={cycleFace}
        title={lang === "bn" ? "ওয়াচ ফেস বদলাতে ট্যাপ করুন" : "Tap watch to switch style"}
        className="group flex shrink-0 flex-col items-center gap-1 transition active:scale-95"
      >
        <div className="transition-transform duration-200 group-hover:scale-105">
          {renderDial(true)}
        </div>
        <span className="text-[9px] font-semibold uppercase tracking-wider text-brand-sand/80">
          {lang === "bn" ? activeLabel?.labelBn : activeLabel?.labelEn} •{" "}
          {lang === "bn" ? "ট্যাপ" : "Tap"}
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3.5">
      {/* 1-Tap Watch Face Selector */}
      <div className="grid w-full grid-cols-4 gap-1.5 rounded-full border border-white/10 bg-black/30 p-1 shadow-inner">
        {WATCH_FACES.map((item) => {
          const active = face === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectFace(item.id)}
              className={`truncate rounded-full px-2 py-1 text-[10px] font-bold transition ${
                active
                  ? "bg-gradient-to-b from-[#FDE68A] to-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {lang === "bn" ? item.labelBn : item.labelEn}
            </button>
          );
        })}
      </div>

      {/* Fixed-Dimension Watch Frame */}
      <div className="flex items-center justify-center py-1">{renderDial(false)}</div>

      {/* Live Countdown Footer */}
      {countdownValue && (
        <div className="flex w-full items-center justify-between rounded-2xl border border-brand-gold/25 bg-black/30 px-3.5 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-brand-sand">
            <FiClock className="h-3.5 w-3.5 text-brand-gold" />
            <span>{countdownLabel ?? (lang === "bn" ? "পরবর্তী সময়" : "Next Event")}</span>
          </span>
          <span className="font-mono text-sm font-bold text-white">{countdownValue}</span>
        </div>
      )}
    </div>
  );
}
