"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  FiCompass,
  FiExternalLink,
  FiGift,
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

type PlaceType = "mosque" | "halal";

type Place = {
  id: string | number;
  lat: number;
  lon: number;
  name: string;
  type: PlaceType;
  distance?: number;
};

type OverpassElement = {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const OSM_CACHE_KEY = "rramadhan_nearby_osm_cache_v1";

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
  const [osmPlaces, setOsmPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | PlaceType>("all");
  const [radiusKm, setRadiusKm] = useState<2 | 5 | 10>(5);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(12);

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

  const fetchNearbyOsm = useCallback(
    async (coords: [number, number], radius: number) => {
      setLoading(true);
      setError(null);

      const [lat, lon] = coords;
      const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)},${radius}`;

      let hasCached = false;
      try {
        const raw = localStorage.getItem(OSM_CACHE_KEY);
        if (raw) {
          const parsedCache = JSON.parse(raw) as { key?: string; places?: Place[] };
          if (parsedCache.key === cacheKey && Array.isArray(parsedCache.places) && parsedCache.places.length > 0) {
            setOsmPlaces(parsedCache.places);
            hasCached = true;
          }
        }
      } catch {
        // Ignore cache error
      }

      let elements: OverpassElement[] | null = null;
      try {
        const res = await fetch(
          `/api/nearby/osm?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radius=${encodeURIComponent(radius)}`
        );
        if (res.ok) {
          const data = (await res.json()) as { elements?: OverpassElement[] };
          if (Array.isArray(data.elements)) {
            elements = data.elements;
          }
        }
      } catch {
        // Fallback handled below
      }

      if (!elements) {
        if (!hasCached) {
          setError(
            lang === "bn"
              ? "ম্যাপ সার্ভার থেকে তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
              : "Could not reach map servers. Please try again."
          );
        }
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
        const isMosque = tags.amenity === "place_of_worship" || tags.building === "mosque";

        const fallbackName = isMosque
          ? lang === "bn"
            ? "স্থানীয় মসজিদ"
            : "Local Mosque"
          : lang === "bn"
            ? "হালাল রেস্তোরাঁ"
            : "Halal Restaurant";

        const name =
          (lang === "bn"
            ? tags["name:bn"] || tags.name || tags["name:en"]
            : tags["name:en"] || tags.name || tags["name:bn"]) || fallbackName;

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
      setOsmPlaces(parsed);
      try {
        localStorage.setItem(OSM_CACHE_KEY, JSON.stringify({ key: cacheKey, places: parsed }));
      } catch {
        // Ignore storage error
      }
      setLoading(false);
    },
    [lang]
  );

  useEffect(() => {
    if (!userCoords) return;
    void fetchNearbyOsm(userCoords, radiusKm);
  }, [userCoords, radiusKm, fetchNearbyOsm]);

  const counts = useMemo(
    () => ({
      all: osmPlaces.length,
      mosque: osmPlaces.filter((p) => p.type === "mosque").length,
      halal: osmPlaces.filter((p) => p.type === "halal").length
    }),
    [osmPlaces]
  );

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return osmPlaces.filter((p) => {
      if (activeTab !== "all" && p.type !== activeTab) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q);
    });
  }, [osmPlaces, activeTab, searchQuery]);

  useEffect(() => {
    setVisibleCount(12);
  }, [activeTab, searchQuery, radiusKm]);

  const paginatedPlaces = useMemo(
    () => filteredPlaces.slice(0, visibleCount),
    [filteredPlaces, visibleCount]
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 overflow-x-hidden px-4 py-10 pb-28 sm:px-6 sm:py-14">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
            {lang === "bn" ? "মসজিদ ও হালাল খাবার" : "Mosques & Halal Finder"}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {lang === "bn" ? "কাছাকাছি মসজিদ" : "Nearby Places"}
          </h1>
          <p className="mt-1 text-sm text-slate-300 sm:text-base">
            {lang === "bn"
              ? "আপনার আশেপাশের মসজিদ এবং হালাল খাবার জায়গা ম্যাপে দেখুন।"
              : "Find nearby mosques and halal food spots around your current location."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/iftar"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500 hover:text-brand-deep"
          >
            <FiGift className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "ইফতার হাব" : "Iftar Hub"}</span>
          </Link>

          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/25 bg-brand-deep/75 px-3.5 py-2 text-xs font-medium text-brand-sand transition hover:border-brand-gold/50 hover:text-white"
          >
            <FiMapPin className="h-3.5 w-3.5 text-brand-gold" />
            <span className="max-w-[140px] truncate">
              {locationLabel || (lang === "bn" ? "লোকেশন..." : "Locating...")}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => userCoords && void fetchNearbyOsm(userCoords, radiusKm)}
            disabled={loading}
            aria-label="Refresh nearby places"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:border-brand-gold/40 hover:text-white disabled:opacity-50"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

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

      <section className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 w-full items-center gap-2 overflow-x-auto pb-1 sm:w-auto sm:flex-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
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
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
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

          <div className="flex items-center justify-between gap-2 text-xs sm:justify-end">
            <span className="text-slate-400">{lang === "bn" ? "দূরত্ব:" : "Radius:"}</span>
            <div className="flex items-center gap-1.5">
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
        </div>

        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === "bn" ? "মসজিদ বা স্থানের নাম খুঁজুন..." : "Filter mosques or halal spots..."}
            className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
          />
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => userCoords && void fetchNearbyOsm(userCoords, radiusKm)}
            className="rounded-full border border-amber-400/40 px-3 py-1 font-semibold hover:bg-amber-500/20"
          >
            {lang === "bn" ? "আবার চেষ্টা করুন" : "Retry"}
          </button>
        </div>
      )}

      {loading && osmPlaces.length === 0 ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-3xl bg-white/5" />
          ))}
        </div>
      ) : filteredPlaces.length > 0 ? (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedPlaces.map((place) => (
              <article
                key={`${place.type}-${place.id}`}
                className="group flex flex-col justify-between gap-3 rounded-3xl border border-brand-gold/15 bg-brand-deep/65 p-5 shadow-lg backdrop-blur transition-all hover:-translate-y-0.5 hover:border-brand-gold/40 hover:bg-brand-emerald/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        place.type === "mosque"
                          ? "border-brand-teal/35 bg-brand-teal/15 text-brand-teal"
                          : "border-amber-400/35 bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {place.type === "mosque"
                        ? lang === "bn"
                          ? "মসজিদ"
                          : "Mosque"
                        : lang === "bn"
                          ? "হালাল খাবার"
                          : "Halal Food"}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-white transition group-hover:text-brand-gold">
                      {place.name}
                    </h3>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-brand-sand">
                    <FiNavigation className="h-3 w-3 text-brand-gold" />
                    {place.distance !== undefined
                      ? `${lang === "bn" ? toBanglaDigits(place.distance.toFixed(1)) : place.distance.toFixed(1)} km`
                      : "--"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setMapCenter([place.lat, place.lon])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 transition hover:text-white"
                  >
                    <FiCompass className="h-3.5 w-3.5 text-brand-teal" />
                    <span>{lang === "bn" ? "ম্যাপে দেখুন" : "View on Map"}</span>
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
            ))}
          </div>

          {filteredPlaces.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 12)}
                className="btn-gold rounded-full px-6 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                {lang === "bn"
                  ? `আরও দেখুন (${toBanglaDigits(filteredPlaces.length - visibleCount)}টি বাকি)`
                  : `Load More (${filteredPlaces.length - visibleCount} remaining)`}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            {lang === "bn" ? "এই ক্যাটাগরিতে কোনো স্থান পাওয়া যায়নি" : "No places found"}
          </p>
        </div>
      )}
    </main>
  );
}
