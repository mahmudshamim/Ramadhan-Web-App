"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  FiCompass,
  FiExternalLink,
  FiMapPin,
  FiNavigation,
  FiRefreshCw,
  FiSearch
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { loadSettings, type AppSettings } from "../../lib/settings";
import { CITY_OPTIONS } from "../../lib/cities";
import { toBanglaDigits } from "../../lib/i18n-utils";

const Map = dynamic(() => import("../../components/Map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] w-full animate-pulse items-center justify-center rounded-3xl border border-brand-gold/20 bg-brand-deep/60">
      <p className="text-sm text-slate-400">Loading Map...</p>
    </div>
  )
});

type Place = {
  id: number;
  lat: number;
  lon: number;
  name: string;
  type: "mosque" | "halal";
  distance?: number;
};

type OverpassElement = {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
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

export default function NearbyPage() {
  const { lang } = useLang();
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "mosque" | "halal">("all");
  const [radiusKm, setRadiusKm] = useState<2 | 5 | 10>(5);
  const [searchQuery, setSearchQuery] = useState("");

  const applyFallbackLocation = useCallback((settings: AppSettings) => {
    if (settings.lat && settings.lon) {
      const coords: [number, number] = [settings.lat, settings.lon];
      setUserCoords(coords);
      setMapCenter(coords);
      setLocationLabel(
        settings.locationLabel || settings.city || `${settings.lat.toFixed(3)}, ${settings.lon.toFixed(3)}`
      );
      return;
    }
    if (settings.city) {
      const city = CITY_OPTIONS.find((c) => c.name === settings.city);
      if (city) {
        const coords: [number, number] = [city.lat, city.lon];
        setUserCoords(coords);
        setMapCenter(coords);
        setLocationLabel(`${city.name}, ${city.country}`);
        return;
      }
    }
    const dhaka: [number, number] = [23.8103, 90.4125];
    setUserCoords(dhaka);
    setMapCenter(dhaka);
    setLocationLabel("Dhaka, Bangladesh");
  }, []);

  const detectLocation = useCallback(() => {
    const settings = loadSettings();
    if (settings.useGPS && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserCoords(coords);
          setMapCenter(coords);
          setLocationLabel(
            settings.locationLabel ||
              `${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`
          );
        },
        () => {
          applyFallbackLocation(settings);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    } else {
      applyFallbackLocation(settings);
    }
  }, [applyFallbackLocation]);

  useEffect(() => {
    detectLocation();
  }, [detectLocation]);

  const fetchNearbyPlaces = useCallback(async (coords: [number, number], radius: number) => {
    setLoading(true);
    setError(null);

    const [lat, lon] = coords;
    const radiusMeters = radius * 1000;

    // Use nwr + out center so both node & building way mosques have coordinates
    const query = `
      [out:json][timeout:25];
      (
        nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lon});
        nwr["building"="mosque"](around:${radiusMeters},${lat},${lon});
        nwr["diet:halal"="yes"](around:${radiusMeters},${lat},${lon});
        nwr["cuisine"~"halal",i](around:${radiusMeters},${lat},${lon});
      );
      out center;
    `;

    let elements: OverpassElement[] | null = null;
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: `data=${encodeURIComponent(query)}`
        });
        if (!response.ok) continue;
        const data = (await response.json()) as { elements?: OverpassElement[] };
        if (Array.isArray(data.elements)) {
          elements = data.elements;
          break;
        }
      } catch {
        // Try next mirror
      }
    }

    if (!elements) {
      setError(
        lang === "bn"
          ? "ম্যাপ সার্ভার থেকে তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
          : "Could not reach map servers. Please try again."
      );
      setLoading(false);
      return;
    }

    const seenKeys = new Set<string>();
    const parsed: Place[] = [];

    for (const el of elements) {
      const pLat = el.lat ?? el.center?.lat;
      const pLon = el.lon ?? el.center?.lon;
      if (typeof pLat !== "number" || typeof pLon !== "number") continue;

      const tags = el.tags ?? {};
      const isMosque =
        tags.amenity === "place_of_worship" || tags.building === "mosque";

      const fallbackName = isMosque
        ? lang === "bn"
          ? "স্থানীয় মসজিদ"
          : "Local Mosque"
        : lang === "bn"
          ? "হালাল রেস্তোরাঁ"
          : "Halal Restaurant";

      const name =
        (lang === "bn" ? tags["name:bn"] || tags.name || tags["name:en"] : tags["name:en"] || tags.name || tags["name:bn"]) ||
        fallbackName;

      const dedupeKey = `${name.toLowerCase()}-${pLat.toFixed(4)}-${pLon.toFixed(4)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      parsed.push({
        id: el.id,
        lat: pLat,
        lon: pLon,
        name,
        type: isMosque ? "mosque" : "halal",
        distance: calculateDistance(lat, lon, pLat, pLon)
      });
    }

    parsed.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
    setPlaces(parsed);
    setLoading(false);
  }, [lang]);

  useEffect(() => {
    if (!userCoords) return;
    void fetchNearbyPlaces(userCoords, radiusKm);
  }, [userCoords, radiusKm, fetchNearbyPlaces]);

  const counts = useMemo(() => {
    const mosque = places.filter((p) => p.type === "mosque").length;
    const halal = places.filter((p) => p.type === "halal").length;
    return { all: places.length, mosque, halal };
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return places.filter((p) => {
      if (activeTab !== "all" && p.type !== activeTab) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q);
    });
  }, [places, activeTab, searchQuery]);

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
            {lang === "bn" ? "মসজিদ ও হালাল লোকেটর" : "Mosque & Halal Finder"}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {lang === "bn" ? "কাছাকাছি" : "Nearby Places"}
          </h1>
          <p className="mt-1 text-sm text-slate-300 sm:text-base">
            {lang === "bn"
              ? "আপনার আশেপাশের মসজিদ এবং হালাল খাবারের স্থান খুঁজুন।"
              : "Discover mosques and halal food spots around your location."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings"
            className="inline-flex items-center gap-2 rounded-full border border-brand-gold/25 bg-brand-deep/75 px-3.5 py-1.5 text-xs font-medium text-brand-sand transition hover:border-brand-gold/50 hover:text-white"
          >
            <FiMapPin className="h-3.5 w-3.5 text-brand-gold" />
            <span className="max-w-[180px] truncate">
              {locationLabel || (lang === "bn" ? "লোকেশন..." : "Locating...")}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => {
              if (userCoords) void fetchNearbyPlaces(userCoords, radiusKm);
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-white disabled:opacity-50"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{lang === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
          </button>
        </div>
      </header>

      {/* Map Section */}
      <section className="relative h-[360px] w-full sm:h-[420px]">
        {mapCenter ? (
          <Map center={mapCenter} places={filteredPlaces} />
        ) : (
          <div className="flex h-full w-full animate-pulse items-center justify-center rounded-3xl border border-brand-gold/20 bg-brand-deep/60">
            <p className="text-sm text-slate-400">
              {lang === "bn" ? "লোকেশন শনাক্ত হচ্ছে..." : "Locating..."}
            </p>
          </div>
        )}
      </section>

      {/* Controls Bar: Filter Tabs + Radius + Search */}
      <section className="flex flex-col gap-3 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", lang === "bn" ? "সব" : "All", counts.all],
                ["mosque", lang === "bn" ? "মসজিদ" : "Mosques", counts.mosque],
                ["halal", lang === "bn" ? "হালাল খাবার" : "Halal Food", counts.halal]
              ] as const
            ).map(([key, label, count]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? "bg-brand-deep/15 text-brand-deep" : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {lang === "bn" ? toBanglaDigits(count) : count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Radius Pills */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400">{lang === "bn" ? "দূরত্ব:" : "Radius:"}</span>
            {([2, 5, 10] as const).map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                  radiusKm === km
                    ? "border-brand-teal bg-brand-teal text-brand-deep"
                    : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
                }`}
              >
                {lang === "bn" ? `${toBanglaDigits(km)} কিমি` : `${km} km`}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === "bn"
                ? "মসজিদ বা স্থানের নাম দিয়ে খুঁজুন..."
                : "Filter places by name..."
            }
            className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
          />
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => userCoords && void fetchNearbyPlaces(userCoords, radiusKm)}
            className="rounded-full border border-amber-400/40 px-3 py-1 font-semibold hover:bg-amber-500/20"
          >
            {lang === "bn" ? "আবার চেষ্টা করুন" : "Retry"}
          </button>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-3xl bg-white/5" />
          ))}
        </div>
      ) : filteredPlaces.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlaces.map((place) => {
            const isMosque = place.type === "mosque";
            return (
              <article
                key={`${place.type}-${place.id}`}
                className="group flex flex-col justify-between gap-4 rounded-3xl border border-brand-gold/15 bg-brand-deep/65 p-5 shadow-lg backdrop-blur transition-all hover:-translate-y-0.5 hover:border-brand-gold/40 hover:bg-brand-emerald/35"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isMosque
                          ? "border-brand-teal/35 bg-brand-teal/15 text-brand-teal"
                          : "border-brand-gold/35 bg-brand-gold/15 text-brand-gold"
                      }`}
                    >
                      {isMosque
                        ? lang === "bn"
                          ? "মসজিদ"
                          : "Mosque"
                        : lang === "bn"
                          ? "হালাল খাবার"
                          : "Halal Food"}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-brand-sand">
                      <FiNavigation className="h-3 w-3 text-brand-gold" />
                      {place.distance !== undefined
                        ? `${lang === "bn" ? toBanglaDigits(place.distance.toFixed(1)) : place.distance.toFixed(1)} km`
                        : "--"}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-white transition group-hover:text-brand-gold">
                    {place.name}
                  </h3>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setMapCenter([place.lat, place.lon])}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
                  >
                    <FiCompass className="h-3.5 w-3.5 text-brand-teal" />
                    <span>{lang === "bn" ? "ম্যাপে দেখুন" : "Focus Map"}</span>
                  </button>

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-xs font-semibold text-brand-sand transition hover:bg-brand-gold hover:text-brand-deep"
                  >
                    <span>{lang === "bn" ? "দিকনির্দেশনা" : "Directions"}</span>
                    <FiExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            {lang === "bn" ? "এই দূরত্বে কোনো স্থান পাওয়া যায়নি" : "No places found within this radius"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "bn"
              ? "দূরত্ব ১০ কিমি করে অথবা অন্য লোকেশন দিয়ে চেষ্টা করুন।"
              : "Try increasing the search radius to 10 km or updating your location in Settings."}
          </p>
        </div>
      )}
    </main>
  );
}
