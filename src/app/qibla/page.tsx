"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiCheckCircle, FiCompass, FiMapPin, FiNavigation } from "react-icons/fi";
import PageHero from "../../components/PageHero";
import { useLang } from "../../lib/i18n";
import { loadSettings } from "../../lib/settings";
import { CITY_OPTIONS } from "../../lib/cities";
import { toBanglaDigits } from "../../lib/i18n-utils";

const KAABA_LAT = 21.422487;
const KAABA_LONG = 39.826206;

function computeDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function QiblaPage() {
  const { lang } = useLang();
  const [heading, setHeading] = useState<number | null>(null);
  const [qiblaBearing, setQiblaBearing] = useState<number | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [locationName, setLocationName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const calculateQibla = (lat: number, long: number) => {
    const phiK = (KAABA_LAT * Math.PI) / 180.0;
    const lambdaK = (KAABA_LONG * Math.PI) / 180.0;
    const phi = (lat * Math.PI) / 180.0;
    const lambda = (long * Math.PI) / 180.0;

    const y = Math.sin(lambdaK - lambda);
    const x = Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(lambdaK - lambda);

    const bearing = (Math.atan2(y, x) * 180.0) / Math.PI;
    setQiblaBearing((bearing + 360) % 360);
    setDistanceKm(Math.round(computeDistanceKm(lat, long, KAABA_LAT, KAABA_LONG)));
  };

  const useManualLocation = () => {
    const settings = loadSettings();
    if (settings.lat && settings.lon) {
      calculateQibla(settings.lat, settings.lon);
      setLocationName(
        settings.locationLabel || settings.city || `${settings.lat.toFixed(2)}, ${settings.lon.toFixed(2)}`
      );
      return;
    }
    if (settings.city) {
      const cityData = CITY_OPTIONS.find((c) => c.name === settings.city);
      if (cityData) {
        calculateQibla(cityData.lat, cityData.lon);
        setLocationName(`${cityData.name}, ${cityData.country}`);
        return;
      }
    }
    calculateQibla(23.8103, 90.4125);
    setLocationName("Dhaka, Bangladesh");
  };

  const getLocation = (highAccuracy = true) => {
    if (!navigator.geolocation) {
      useManualLocation();
      setError(lang === "bn" ? "আপনার ডিভাইসে জিপিএস নেই।" : "Geolocation not supported.");
      return;
    }

    setError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        calculateQibla(latitude, longitude);
        const settings = loadSettings();
        setLocationName(
          settings.locationLabel || `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`
        );
        setError(null);
      },
      (err) => {
        if (highAccuracy) {
          getLocation(false);
          return;
        }
        useManualLocation();

        if (err.code === 1) {
          setError(lang === "bn" ? "লোকেশন অনুমতি দিন।" : "Please enable location permission.");
        } else if (err.code === 3) {
          setError(lang === "bn" ? "লোকেশন টাইমআউট। আবার চেষ্টা করুন।" : "Location timeout. Please retry.");
        } else {
          setError(lang === "bn" ? "লোকেশন পাওয়া যাচ্ছে না।" : "Location unavailable. Using saved city.");
        }
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  const handleOrientation = (event: DeviceOrientationEvent) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const webkitHeading = (event as any).webkitCompassHeading;
    if (typeof webkitHeading === "number") {
      setHeading(webkitHeading);
    } else if (typeof event.alpha === "number") {
      setHeading((360 - event.alpha) % 360);
    }
  };

  useEffect(() => {
    setIsIOS(
      typeof window !== "undefined" &&
        typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
          .requestPermission === "function"
    );

    const settings = loadSettings();
    if (settings.useGPS) {
      getLocation();
    } else {
      useManualLocation();
    }

    return () => {
      window.removeEventListener("deviceorientationabsolute", handleOrientation, true);
      window.removeEventListener("deviceorientation", handleOrientation, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const requestAccess = async () => {
    if (isIOS) {
      try {
        const reqPerm = (
          DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }
        ).requestPermission;
        const response = await reqPerm();
        if (response === "granted") {
          setPermissionGranted(true);
          window.addEventListener("deviceorientation", handleOrientation, true);
        } else {
          setError(lang === "bn" ? "কম্পাস অনুমতি দেয়া হয়নি।" : "Compass permission denied.");
        }
      } catch {
        setError(lang === "bn" ? "কম্পাস চালু করা যায়নি।" : "Could not enable compass.");
      }
    } else {
      setPermissionGranted(true);
      window.addEventListener("deviceorientationabsolute", handleOrientation, true);
      window.addEventListener("deviceorientation", handleOrientation, true);
    }
  };

  const compassRotation = heading !== null ? -heading : 0;
  const relativeAngle =
    qiblaBearing !== null && heading !== null ? ((qiblaBearing - heading + 540) % 360) - 180 : null;
  const isAligned = relativeAngle !== null && Math.abs(relativeAngle) <= 6;

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center gap-6 px-4 py-10 pb-28 text-center sm:px-6">
      {/* Header + Location Pill */}
      <PageHero
        badge={lang === "bn" ? "কাবা অভিমুখ" : "Kaaba Direction Finder"}
        badgeIcon={<FiCompass className="h-3.5 w-3.5" />}
        title={lang === "bn" ? "কিবলা কম্পাস" : "Qibla Compass"}
        subtitle={
          lang === "bn"
            ? "আপনার বর্তমান অবস্থান অনুযায়ী সঠিক কিবলার দিক নির্ণয় করুন।"
            : "Find the exact direction toward the Kaaba from your current location."
        }
        className="text-left"
        actions={
          <Link
            href="/settings"
            className="inline-flex items-center gap-2 rounded-full border border-brand-gold/30 bg-brand-deep/80 px-4 py-2 text-xs font-medium text-brand-sand transition hover:border-brand-gold/55 hover:text-white"
          >
            <FiMapPin className="h-3.5 w-3.5 text-brand-gold" />
            <span>{locationName || (lang === "bn" ? "লোকেশন শনাক্ত হচ্ছে..." : "Detecting location...")}</span>
          </Link>
        }
      />

      {/* Main Compass Dial */}
      <div
        className={`relative flex h-80 w-80 items-center justify-center rounded-full border-2 bg-gradient-to-br from-brand-emerald/75 via-brand-deep/95 to-brand-deep shadow-2xl transition-all duration-300 sm:h-[340px] sm:w-[340px] ${
          isAligned
            ? "border-brand-teal shadow-[0_0_55px_rgba(102,195,177,0.3)]"
            : "border-brand-gold/30 shadow-[0_0_45px_rgba(227,193,122,0.12)]"
        }`}
      >
        {/* Inner Decorative Ring */}
        <div className="pointer-events-none absolute inset-6 rounded-full border border-white/10" />

        {/* Enable Compass Overlay */}
        {!permissionGranted && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-full bg-brand-deep/75 p-6 backdrop-blur-sm">
            <FiCompass className="h-10 w-10 text-brand-gold" />
            <button
              type="button"
              onClick={requestAccess}
              className="btn-gold rounded-full px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] transition hover:scale-105 active:scale-95"
            >
              {lang === "bn" ? "কম্পাস চালু করুন" : "Enable Compass"}
            </button>
            <p className="max-w-[200px] text-[11px] text-slate-400">
              {lang === "bn"
                ? "লাইভ কম্পাস দেখতে ডিভাইস সেন্সর অনুমতি দিন।"
                : "Allow sensor access for live compass rotation."}
            </p>
          </div>
        )}

        {/* Rotating Compass Rose */}
        <div
          className="absolute inset-0 transition-transform duration-300 ease-out"
          style={{ transform: `rotate(${compassRotation}deg)` }}
        >
          <div className="absolute left-1/2 top-4 -translate-x-1/2 text-sm font-bold text-brand-gold">
            N
          </div>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-bold text-slate-400">
            S
          </div>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
            E
          </div>
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
            W
          </div>

          {[...Array(24)].map((_, i) => (
            <div
              key={i}
              className="absolute left-1/2 top-0 h-full w-px"
              style={{ transform: `translateX(-50%) rotate(${i * 15}deg)` }}
            >
              <div className={`mx-auto w-px ${i % 6 === 0 ? "h-3 bg-brand-gold/50" : "h-1.5 bg-white/15"}`} />
            </div>
          ))}
        </div>

        {/* Qibla Pointer Needle */}
        {qiblaBearing !== null && (
          <div
            className="absolute inset-0 transition-transform duration-300 ease-out"
            style={{ transform: `rotate(${compassRotation + qiblaBearing}deg)` }}
          >
            <div className="absolute left-1/2 top-7 flex -translate-x-1/2 flex-col items-center">
              {/* Kaaba Emblem */}
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-lg transition-colors ${
                  isAligned
                    ? "border-brand-teal bg-brand-teal text-brand-deep"
                    : "border-brand-gold bg-brand-deep text-brand-gold"
                }`}
              >
                <span className="h-3.5 w-3.5 rounded-sm border-2 border-current" />
              </div>
              {/* Needle Line */}
              <div
                className={`mt-1 h-16 w-1 rounded-full ${
                  isAligned
                    ? "bg-brand-teal shadow-[0_0_16px_rgba(102,195,177,0.8)]"
                    : "bg-gradient-to-b from-brand-gold to-brand-gold/20 shadow-[0_0_14px_rgba(252,211,77,0.5)]"
                }`}
              />
            </div>
          </div>
        )}

        {/* Center Pivot */}
        <div className="z-10 flex h-12 w-12 flex-col items-center justify-center rounded-full border border-brand-gold/40 bg-brand-deep shadow-xl">
          <span className="text-[10px] font-bold tabular-nums text-white">
            {qiblaBearing !== null ? `${Math.round(qiblaBearing)}°` : "--"}
          </span>
        </div>
      </div>

      {/* Alignment Status Pill */}
      {isAligned && (
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-teal/50 bg-brand-teal/15 px-4 py-1.5 text-xs font-semibold text-brand-teal">
          <FiCheckCircle className="h-4 w-4" />
          <span>{lang === "bn" ? "কিবলার দিকে সঠিক অবস্থানে আছেন!" : "Aligned with Qibla!"}</span>
        </div>
      )}

      {/* Metrics Cards */}
      <div className="grid w-full grid-cols-2 gap-3">
        <div className="rounded-2xl border border-brand-gold/20 bg-brand-deep/65 p-4 shadow-lg backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-sand/80">
            {lang === "bn" ? "কাবার দিক" : "Qibla Angle"}
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand-gold">
            {qiblaBearing !== null
              ? `${lang === "bn" ? toBanglaDigits(qiblaBearing.toFixed(1)) : qiblaBearing.toFixed(1)}°`
              : "--"}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-brand-deep/65 p-4 shadow-lg backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-teal">
            {lang === "bn" ? "কাবা দূরত্ব" : "Distance to Kaaba"}
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
            {distanceKm !== null
              ? `${lang === "bn" ? toBanglaDigits(distanceKm) : distanceKm.toLocaleString()} km`
              : "--"}
          </p>
        </div>
      </div>

      <p className="max-w-xs text-xs leading-relaxed text-slate-400">
        {lang === "bn"
          ? "সঠিক ফলাফলের জন্য ফোনটি সমতল রাখুন এবং ধাতব বা চৌম্বকীয় বস্তু থেকে দূরে থাকুন।"
          : "Keep your device flat and away from magnetic objects for accurate calibration."}
      </p>

      {error && (
        <div className="flex flex-col items-center gap-2.5">
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            {error}
          </p>
          <button
            type="button"
            onClick={() => getLocation(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-white"
          >
            <FiNavigation className="h-3.5 w-3.5 text-brand-gold" />
            <span>{lang === "bn" ? "জিপিএস রিফ্রেশ" : "Retry GPS"}</span>
          </button>
        </div>
      )}
    </main>
  );
}
