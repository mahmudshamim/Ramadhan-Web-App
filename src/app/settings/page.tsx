"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FiBell, FiCheck, FiClock, FiDownload, FiGlobe, FiMapPin, FiNavigation, FiSearch, FiSend, FiSmartphone } from "react-icons/fi";
import { findDistrictByName, findNearestDistrict, searchDistricts } from "../../lib/cities";
import { AppSettings, defaultSettings, loadSettings, saveSettings } from "../../lib/settings";
import { cancelReminder } from "../../lib/notifications";
import {
  getActivePushSubscription,
  isPushSupported,
  sendTestPush,
  subscribeToPush,
  unsubscribeFromPush
} from "../../lib/pushClient";
import { saveJSON } from "../../lib/storage";
import { useLang } from "../../lib/i18n";
import { trackEvent } from "../../lib/analytics";
import {
  getLocationCity,
  getLocationLabel,
  reverseGeocodeLocation,
  searchLocations,
  type GeocodedLocation
} from "../../lib/geocoding";

export default function SettingsPage() {
  const { lang, setLang, t } = useLang();
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [statusKey, setStatusKey] = useState<string>("");
  const [dirty, setDirty] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [districtSearch, setDistrictSearch] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("All");
  const [locationResults, setLocationResults] = useState<GeocodedLocation[]>([]);
  const [locationStatusKey, setLocationStatusKey] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const suppressNextLocationSearch = useRef(false);
  const [locationSavedBadge, setLocationSavedBadge] = useState(false);
  const lastSehriMarginRef = useRef<number>(defaultSettings.imsakOffsetMin);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<string>("");

  useEffect(() => {
    setSettings(loadSettings());
    const supported = isPushSupported();
    setPushSupported(supported);
    if (supported) {
      getActivePushSubscription().then((sub) => setPushEnabled(Boolean(sub)));
    }
  }, []);

  useEffect(() => {
    if (suppressNextLocationSearch.current) {
      suppressNextLocationSearch.current = false;
      setLocationResults([]);
      return;
    }

    const query = locationQuery.trim();
    if (query.length < 2) {
      setLocationResults([]);
      if (query.length === 0) setLocationStatusKey("");
      return;
    }

    let ignore = false;
    const timeoutId = window.setTimeout(async () => {
      setIsSearching(true);
      setLocationStatusKey("");
      try {
        const results = await searchLocations(query, lang);
        if (!ignore) {
          setLocationResults(results);
          if (results.length === 0) setLocationStatusKey("settings.location.noResults");
        }
      } catch {
        if (!ignore) {
          setLocationResults([]);
          setLocationStatusKey("settings.location.searchFailed");
        }
      } finally {
        if (!ignore) setIsSearching(false);
      }
    }, 350);

    return () => {
      ignore = true;
      window.clearTimeout(timeoutId);
    };
  }, [locationQuery, lang]);

  const update = (patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const updateAndSaveLocation = (patch: Partial<AppSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveSettings(next);
      return next;
    });
    setDirty(false);
    setLocationSavedBadge(true);
    window.setTimeout(() => setLocationSavedBadge(false), 2500);
  };

  const updateJamaat = (prayer: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha", value: string) => {
    setSettings((current) => ({
      ...current,
      jamaatTimes: {
        ...(current.jamaatTimes ?? {}),
        [prayer]: value
      }
    }));
    setDirty(true);
  };

  const handleSave = () => {
    saveSettings(settings);
    setDirty(false);
    setLocationStatusKey("");
    setStatusKey("settings.status.saved");
  };

  const handleGPS = () => {
    if (!navigator.geolocation) {
      setStatusKey("settings.status.notSupported");
      return;
    }
    setStatusKey("settings.status.detecting");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = pos.coords.latitude;
        const longitude = pos.coords.longitude;
        updateAndSaveLocation({
          lat: latitude,
          lon: longitude,
          useGPS: true,
          city: undefined,
          locationLabel: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
        });
        try {
          const location = await reverseGeocodeLocation(latitude, longitude, lang);
          updateAndSaveLocation({
            city: getLocationCity(location),
            locationLabel: getLocationLabel(location),
            lat: latitude,
            lon: longitude,
            useGPS: true
          });
        } catch {
          // Keep the coordinates visible if reverse lookup is unavailable.
        }
        setStatusKey("settings.status.detected");
      },
      () => {
        setStatusKey("settings.status.denied");
      }
    );
  };

  const handleLocationSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = locationQuery.trim();
    if (query.length < 2) {
      setLocationStatusKey("settings.location.queryTooShort");
      setLocationResults([]);
      return;
    }

    setIsSearching(true);
    setLocationStatusKey("");
    try {
      const results = await searchLocations(query, lang);
      setLocationResults(results);
      if (results.length === 0) setLocationStatusKey("settings.location.noResults");
    } catch {
      setLocationResults([]);
      setLocationStatusKey("settings.location.searchFailed");
    } finally {
      setIsSearching(false);
    }
  };

  const selectLocation = (location: GeocodedLocation) => {
    const latitude = Number(location.lat);
    const longitude = Number(location.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const label = getLocationLabel(location);
    updateAndSaveLocation({
      city: getLocationCity(location),
      locationLabel: label,
      lat: latitude,
      lon: longitude,
      useGPS: false
    });
    suppressNextLocationSearch.current = true;
    setLocationQuery(label);
    setLocationResults([]);
    setLocationStatusKey("settings.location.selected");
  };

  const coordinatesLabel = typeof settings.lat === "number" && typeof settings.lon === "number"
    ? `${settings.lat.toFixed(4)}, ${settings.lon.toFixed(4)}`
    : "";
  const currentLocationLabel = settings.locationLabel ||
    (!settings.useGPS && settings.city ? settings.city : coordinatesLabel) ||
    t(settings.useGPS ? "settings.location.gpsNotDetected" : "settings.location.unset");

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-5 px-4 py-10 pb-28 sm:gap-6 sm:px-6 sm:py-14">
      <header className="flex flex-col gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
          {lang === "bn" ? "অ্যাপ ও নামাজ সেটিংস" : "Preferences & Calibration"}
        </p>
        <h1 className="font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
          {t("settings.title")}
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 sm:text-base">{t("settings.subtitle")}</p>
      </header>

      <section className="flex flex-col gap-5 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">{t("settings.section.location")}</h2>
            <p className="mt-1 text-sm text-slate-400">{t("settings.section.locationSubtitle")}</p>
          </div>
          {locationSavedBadge && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-teal/40 bg-brand-teal/15 px-3 py-1 text-xs font-semibold text-brand-teal">
              <FiCheck className="h-3.5 w-3.5" />
              {lang === "bn" ? "সেভ হয়েছে" : "Saved"}
            </span>
          )}
        </div>

        {/* Active Location Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-gold/25 bg-gradient-to-r from-brand-emerald/60 via-brand-deep/80 to-brand-deep/90 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">
              <FiMapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-sand/80">
                {t("settings.currentLocation")}
              </p>
              <p className="truncate font-medium text-white">{currentLocationLabel}</p>
              {coordinatesLabel && (
                <p className="text-[11px] tabular-nums text-slate-400">
                  {t("settings.coordinates")}: {coordinatesLabel}
                </p>
              )}
              {(() => {
                const activeDistrict =
                  findDistrictByName(settings.city) ??
                  (settings.lat !== undefined && settings.lon !== undefined
                    ? findNearestDistrict(settings.lat, settings.lon)
                    : undefined);
                if (!activeDistrict) return null;
                return (
                  <p className="mt-0.5 text-[11px] font-medium text-emerald-300">
                    {lang === "bn"
                      ? `ইসলামিক ফাউন্ডেশন জেলা: ${activeDistrict.bnName} (সেহরি ${activeDistrict.sehriOffsetMin >= 0 ? `+${activeDistrict.sehriOffsetMin}` : activeDistrict.sehriOffsetMin}মি, ইফতার ${activeDistrict.iftarOffsetMin >= 0 ? `+${activeDistrict.iftarOffsetMin}` : activeDistrict.iftarOffsetMin}মি)`
                      : `IFB District: ${activeDistrict.name} (Sehri ${activeDistrict.sehriOffsetMin >= 0 ? `+${activeDistrict.sehriOffsetMin}` : activeDistrict.sehriOffsetMin}m, Iftar ${activeDistrict.iftarOffsetMin >= 0 ? `+${activeDistrict.iftarOffsetMin}` : activeDistrict.iftarOffsetMin}m)`}
                  </p>
                );
              })()}
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-brand-gold/25 bg-brand-gold/10 px-3 py-1 text-[11px] font-semibold text-brand-sand">
            {settings.useGPS ? t("settings.gpsMode") : t("settings.manualMode")}
          </span>
        </div>

        {/* One-Tap GPS Detect + Auto GPS Toggle */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleGPS}
            className="btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] transition hover:scale-[1.01] active:scale-95"
          >
            <FiNavigation className="h-4 w-4" />
            {t("settings.detect")}
          </button>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="text-xs font-medium text-slate-300">{t("settings.useGps")}</span>
            <button
              type="button"
              onClick={() => updateAndSaveLocation({ useGPS: !settings.useGPS })}
              className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border px-1 transition ${
                settings.useGPS
                  ? "border-brand-gold/60 bg-brand-gold/20"
                  : "border-white/10 bg-brand-deep/70"
              }`}
              aria-pressed={settings.useGPS}
              aria-label={t("settings.useGps")}
            >
              <span
                className={`h-5 w-5 rounded-full transition ${
                  settings.useGPS ? "translate-x-7 bg-brand-sand" : "translate-x-0 bg-slate-400"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Quick 1-Tap Bangladesh 64 Districts */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-white">
                {lang === "bn" ? "বাংলাদেশের ৬৪ জেলা" : "Bangladesh 64 Districts"}
              </p>
              <p className="text-[11px] text-slate-400">
                {lang === "bn"
                  ? "বিভাগ বা নাম লিখে আপনার জেলা সিলেক্ট করুন"
                  : "Filter by division or type a district name"}
              </p>
            </div>
            <input
              type="text"
              value={districtSearch}
              onChange={(e) => setDistrictSearch(e.target.value)}
              placeholder={lang === "bn" ? "জেলা খুঁজুন (যেমন: শরীয়তপুর)..." : "Search district (e.g. Shariatpur)..."}
              className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none sm:w-56"
            />
          </div>

          {/* Division Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {[
              ["All", lang === "bn" ? "সব (৬৪)" : "All (64)"],
              ["Dhaka", lang === "bn" ? "ঢাকা" : "Dhaka"],
              ["Chattogram", lang === "bn" ? "চট্টগ্রাম" : "Chattogram"],
              ["Sylhet", lang === "bn" ? "সিলেট" : "Sylhet"],
              ["Rajshahi", lang === "bn" ? "রাজশাহী" : "Rajshahi"],
              ["Khulna", lang === "bn" ? "খুলনা" : "Khulna"],
              ["Barishal", lang === "bn" ? "বরিশাল" : "Barishal"],
              ["Rangpur", lang === "bn" ? "রংপুর" : "Rangpur"],
              ["Mymensingh", lang === "bn" ? "ময়মনসিংহ" : "Mymensingh"]
            ].map(([divKey, divLabel]) => {
              const active = selectedDivision === divKey;
              return (
                <button
                  key={divKey}
                  type="button"
                  onClick={() => setSelectedDivision(divKey)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "border-brand-gold bg-brand-gold text-brand-deep"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {divLabel}
                </button>
              );
            })}
          </div>

          <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {searchDistricts(districtSearch)
              .filter((city) => selectedDivision === "All" || city.division === selectedDivision)
              .map((city) => {
                const isSelected = !settings.useGPS && settings.city === city.name;
                return (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => {
                      suppressNextLocationSearch.current = true;
                      trackEvent("district_selected", { district: city.name, source: "settings" });
                      updateAndSaveLocation({
                        city: city.name,
                        locationLabel: `${city.name}, ${city.country}`,
                        lat: city.lat,
                        lon: city.lon,
                        useGPS: false
                      });
                      setLocationQuery("");
                      setLocationResults([]);
                      setLocationStatusKey("");
                    }}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      isSelected
                        ? "border-brand-gold bg-brand-gold/20 text-brand-gold shadow-[0_0_16px_rgba(252,211,77,0.18)]"
                        : "border-white/10 bg-white/5 text-slate-300 hover:border-brand-gold/40 hover:bg-brand-gold/10 hover:text-white"
                    }`}
                  >
                    <span className="block truncate">{lang === "bn" ? city.bnName : city.name}</span>
                    <span className="block truncate text-[10px] text-slate-400">
                      {lang === "bn" ? city.name : city.bnName}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Worldwide Search */}
        <form onSubmit={handleLocationSearch} className="flex flex-col gap-3 border-t border-white/10 pt-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="world-location-search" className="text-sm font-medium text-slate-200">
              {t("settings.location.searchLabel")}
            </label>
            <p className="text-xs leading-relaxed text-slate-400">{t("settings.location.searchHint")}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="world-location-search"
              type="search"
              value={locationQuery}
              onChange={(event) => {
                setLocationQuery(event.target.value);
                setLocationStatusKey("");
              }}
              placeholder={t("settings.location.placeholder")}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-brand-deep/80 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-teal/40 bg-brand-teal/10 px-5 py-2.5 text-sm font-medium text-brand-teal transition hover:bg-brand-teal/15 disabled:opacity-50"
            >
              <FiSearch className="h-4 w-4" />
              {isSearching ? t("settings.location.searching") : t("settings.location.search")}
            </button>
          </div>
          {locationStatusKey && (
            <p role="status" className="text-xs font-medium text-brand-sand">{t(locationStatusKey)}</p>
          )}
          {locationResults.length > 0 && (
            <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1" role="list" aria-label={t("settings.location.results")}>
              {locationResults.map((location) => {
                const label = getLocationLabel(location);
                return (
                  <button
                    key={location.place_id}
                    type="button"
                    onClick={() => selectLocation(location)}
                    className="flex flex-col items-start gap-0.5 rounded-xl border border-white/10 bg-brand-deep/70 px-4 py-2.5 text-left transition hover:border-brand-gold/40 hover:bg-brand-gold/10"
                  >
                    <span className="text-sm font-medium text-white">{label}</span>
                    {location.display_name !== label && (
                      <span className="line-clamp-1 text-xs text-slate-400">{location.display_name}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-700 underline-offset-2 hover:text-slate-400"
            >
              {t("settings.location.attribution")}
            </a>
            <span>•</span>
            <a
              href="https://photon.komoot.io/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-700 underline-offset-2 hover:text-slate-400"
            >
              {t("settings.location.policyLink")}
            </a>
          </div>
        </form>
      </section>

      <section className="flex flex-col gap-5 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">
            <FiClock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{t("settings.section.prayer")}</h2>
            <p className="text-xs text-slate-400">
              {lang === "bn"
                ? "মাজহাব, রিমাইন্ডার এবং সেহরি ও নামাজের সময় কাস্টমাইজ করুন।"
                : "Customize your calculation method, Iftar reminder, and Sehri cutoff."}
            </p>
          </div>
        </div>

        {/* Mazhab Row */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-sm font-semibold text-white">{t("settings.mazhab")}</span>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn" ? "আসরের ওয়াক্ত নির্ধারণের জন্য।" : "Used for Asr prayer calculation."}
            </p>
          </div>
          <div
            className="grid h-11 w-full grid-cols-2 rounded-xl border border-white/10 bg-brand-deep/85 p-1 sm:w-64"
            role="group"
            aria-label={t("settings.mazhab")}
          >
            <button
              type="button"
              aria-pressed={settings.school === 0}
              onClick={() => updateAndSaveLocation({ school: 0 })}
              className={`rounded-lg text-xs font-semibold transition ${
                settings.school === 0
                  ? "bg-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              {lang === "bn" ? "শাফই" : "Shafi’i"}
            </button>
            <button
              type="button"
              aria-pressed={settings.school === 1}
              onClick={() => updateAndSaveLocation({ school: 1 })}
              className={`rounded-lg text-xs font-semibold transition ${
                settings.school === 1
                  ? "bg-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              {lang === "bn" ? "হানাফি" : "Hanafi"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Iftar Alert Before */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <label htmlFor="reminder-offset" className="text-sm font-semibold text-white">
                  {t("settings.reminderOffset")}
                </label>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {t("settings.reminderOffsetHint")}
                </p>
              </div>
              <button
                type="button"
                aria-pressed={settings.iftarAlertEnabled !== false}
                aria-label={lang === "bn" ? "ইফতার অ্যালার্ট চালু/বন্ধ" : "Toggle Iftar alert"}
                onClick={() => {
                  const nextEnabled = settings.iftarAlertEnabled === false;
                  updateAndSaveLocation({ iftarAlertEnabled: nextEnabled });
                  if (!nextEnabled) {
                    cancelReminder();
                    saveJSON("rramadhan_reminder_set", false);
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border px-0.5 transition ${
                  settings.iftarAlertEnabled !== false
                    ? "border-brand-gold/60 bg-brand-gold/25"
                    : "border-white/15 bg-brand-deep/80"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full transition ${
                    settings.iftarAlertEnabled !== false
                      ? "translate-x-5 bg-brand-gold"
                      : "translate-x-0 bg-slate-400"
                  }`}
                />
              </button>
            </div>

            <div
              className={`flex flex-col gap-2 transition-opacity ${
                settings.iftarAlertEnabled === false ? "pointer-events-none opacity-40" : "opacity-100"
              }`}
            >
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 15, 30].map((mins) => {
                  const active = settings.reminderOffsetMin === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={settings.iftarAlertEnabled === false}
                      onClick={() => updateAndSaveLocation({ reminderOffsetMin: mins })}
                      className={`h-9 rounded-lg border text-xs font-semibold transition ${
                        active
                          ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                          : "border-white/10 bg-brand-deep/75 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
              <div className="relative flex items-center">
                <input
                  id="reminder-offset"
                  type="number"
                  min={5}
                  max={60}
                  disabled={settings.iftarAlertEnabled === false}
                  value={settings.reminderOffsetMin}
                  onChange={(e) =>
                    updateAndSaveLocation({
                      reminderOffsetMin: Math.max(1, Math.min(60, Number(e.target.value) || 0))
                    })
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-brand-deep/85 px-3.5 pr-20 text-xs font-semibold tabular-nums text-white focus:border-brand-gold/50 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 text-[11px] text-slate-400">
                  {lang === "bn" ? "মি. আগে" : "min before"}
                </span>
              </div>
            </div>
          </div>

          {/* Sehri Safety Margin */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <label htmlFor="imsak-offset" className="text-sm font-semibold text-white">
                  {t("settings.imsakOffset")}
                </label>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {t("settings.imsakOffsetHint")}
                </p>
              </div>
              <button
                type="button"
                aria-pressed={settings.imsakOffsetMin > 0}
                aria-label={lang === "bn" ? "সেহরি সতর্কতা চালু/বন্ধ" : "Toggle Sehri safety margin"}
                onClick={() => {
                  if (settings.imsakOffsetMin > 0) {
                    lastSehriMarginRef.current = settings.imsakOffsetMin;
                    updateAndSaveLocation({ imsakOffsetMin: 0 });
                  } else {
                    updateAndSaveLocation({
                      imsakOffsetMin: lastSehriMarginRef.current > 0 ? lastSehriMarginRef.current : 19
                    });
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border px-0.5 transition ${
                  settings.imsakOffsetMin > 0
                    ? "border-brand-gold/60 bg-brand-gold/25"
                    : "border-white/15 bg-brand-deep/80"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full transition ${
                    settings.imsakOffsetMin > 0
                      ? "translate-x-5 bg-brand-gold"
                      : "translate-x-0 bg-slate-400"
                  }`}
                />
              </button>
            </div>

            <div
              className={`flex flex-col gap-2 transition-opacity ${
                settings.imsakOffsetMin === 0 ? "pointer-events-none opacity-40" : "opacity-100"
              }`}
            >
              <div className="grid grid-cols-4 gap-2">
                {[0, 10, 15, 19].map((mins) => {
                  const active = settings.imsakOffsetMin === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={settings.imsakOffsetMin === 0}
                      onClick={() => {
                        if (mins > 0) lastSehriMarginRef.current = mins;
                        updateAndSaveLocation({ imsakOffsetMin: mins });
                      }}
                      className={`h-9 rounded-lg border text-xs font-semibold transition ${
                        active
                          ? "border-brand-gold bg-brand-gold text-brand-deep shadow-sm"
                          : "border-white/10 bg-brand-deep/75 text-slate-300 hover:border-brand-gold/40 hover:text-white"
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
              <div className="relative flex items-center">
                <input
                  id="imsak-offset"
                  type="number"
                  min={0}
                  max={60}
                  disabled={settings.imsakOffsetMin === 0}
                  value={settings.imsakOffsetMin}
                  onChange={(e) => {
                    const nextVal = Math.max(0, Math.min(60, Number(e.target.value) || 0));
                    if (nextVal > 0) lastSehriMarginRef.current = nextVal;
                    updateAndSaveLocation({ imsakOffsetMin: nextVal });
                  }}
                  className="h-10 w-full rounded-xl border border-white/10 bg-brand-deep/85 px-3.5 pr-24 text-xs font-semibold tabular-nums text-white focus:border-brand-gold/50 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 text-[11px] text-slate-400">
                  {lang === "bn" ? "মি. আগে" : "min before Fajr"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Local Time Adjustment (+/- minutes) */}
        <div className="flex flex-col gap-3 rounded-2xl border border-brand-gold/15 bg-gradient-to-r from-brand-emerald/40 via-brand-deep/70 to-brand-deep/85 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              {lang === "bn" ? "লোকাল টাইম অ্যাডজাস্টমেন্ট (± মিনিট)" : "Local Time Adjustment (± minutes)"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
              {lang === "bn"
                ? "মসজিদ বা স্থানীয় ক্যালেন্ডারের সাথে মিলাতে নামাজ, সেহরি ও ইফতারের সময়ে মিনিট যোগ বা বিয়োগ করুন (-৩০ থেকে +৩০)।"
                : "Add or subtract minutes (-30 to +30) across all prayer, Sehri & Iftar times to match your local mosque."}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-brand-gold/30 bg-brand-deep/90 p-1 shadow-inner">
              <button
                type="button"
                aria-label="Decrease adjustment by 1 minute"
                onClick={() => {
                  const next = Math.max(-30, (settings.prayerAdjustMin ?? 0) - 1);
                  updateAndSaveLocation({ prayerAdjustMin: next });
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-base font-bold text-slate-200 transition hover:bg-brand-gold/15 hover:text-brand-gold active:scale-95"
              >
                −
              </button>
              <span className="min-w-[74px] px-2 text-center text-sm font-bold tabular-nums text-brand-sand">
                {(settings.prayerAdjustMin ?? 0) > 0
                  ? `+${settings.prayerAdjustMin}`
                  : settings.prayerAdjustMin ?? 0}{" "}
                {lang === "bn" ? "মি." : "min"}
              </span>
              <button
                type="button"
                aria-label="Increase adjustment by 1 minute"
                onClick={() => {
                  const next = Math.min(30, (settings.prayerAdjustMin ?? 0) + 1);
                  updateAndSaveLocation({ prayerAdjustMin: next });
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-base font-bold text-slate-200 transition hover:bg-brand-gold/15 hover:text-brand-gold active:scale-95"
              >
                +
              </button>
            </div>
            {(settings.prayerAdjustMin ?? 0) !== 0 && (
              <button
                type="button"
                onClick={() => updateAndSaveLocation({ prayerAdjustMin: 0 })}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:border-brand-gold/30 hover:text-white"
              >
                {lang === "bn" ? "রিসেট" : "Reset"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Background Web Push (VAPID) */}
      <section className="flex flex-col gap-4 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/30">
              <FiBell className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white sm:text-lg">
                  {lang === "bn" ? "ব্যাকগ্রাউন্ড ওয়েব পুশ" : "Background Push Notifications"}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    pushEnabled
                      ? "border border-brand-teal/40 bg-brand-teal/15 text-brand-teal"
                      : "border border-white/10 bg-white/5 text-slate-400"
                  }`}
                >
                  {pushEnabled
                    ? lang === "bn"
                      ? "চালু"
                      : "Active"
                    : lang === "bn"
                      ? "বন্ধ"
                      : "Off"}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                {lang === "bn"
                  ? "অ্যাপ বন্ধ থাকলেও ইফতার ও নামাজের রিমাইন্ডার পেতে ব্যাকগ্রাউন্ড পুশ চালু করুন।"
                  : "Receive Iftar and prayer reminders even when the app is closed."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!pushSupported || pushBusy}
            aria-pressed={pushEnabled}
            aria-label={lang === "bn" ? "ব্যাকগ্রাউন্ড পুশ চালু বা বন্ধ করুন" : "Toggle background push"}
            onClick={async () => {
              setPushBusy(true);
              setPushMessage("");
              if (pushEnabled) {
                await unsubscribeFromPush();
                setPushEnabled(false);
                trackEvent("push_disabled");
                setPushMessage(
                  lang === "bn" ? "ব্যাকগ্রাউন্ড পুশ বন্ধ করা হয়েছে।" : "Background push disabled."
                );
              } else {
                const res = await subscribeToPush(settings, lang);
                if (res.ok) {
                  setPushEnabled(true);
                  trackEvent("push_enabled");
                  setPushMessage(
                    lang === "bn"
                      ? "ব্যাকগ্রাউন্ড পুশ সফলভাবে চালু হয়েছে!"
                      : "Background push enabled successfully!"
                  );
                } else {
                  setPushMessage(res.error || "Could not enable push.");
                }
              }
              setPushBusy(false);
            }}
            className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border px-1 transition disabled:opacity-40 ${
              pushEnabled
                ? "border-brand-teal/60 bg-brand-teal/25"
                : "border-white/15 bg-brand-deep/80"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full transition ${
                pushEnabled ? "translate-x-7 bg-brand-teal" : "translate-x-0 bg-slate-400"
              }`}
            />
          </button>
        </div>

        {(pushEnabled || pushMessage || !pushSupported) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div className="min-w-0 flex-1">
              {!pushSupported ? (
                <p className="text-xs text-amber-300/90">
                  {lang === "bn"
                    ? "এই ব্রাউজারে Web Push সাপোর্ট নেই (iPhone-এ প্রথমে Home Screen-এ Install করুন)।"
                    : "Web Push is not supported in this browser (on iPhone, install to Home Screen first)."}
                </p>
              ) : pushMessage ? (
                <p className="text-xs font-medium text-brand-sand">{pushMessage}</p>
              ) : (
                <p className="text-xs text-slate-400">
                  {lang === "bn"
                    ? "সাবস্ক্রিপশন সক্রিয় আছে — টেস্ট করে যাচাই করুন।"
                    : "Subscription is active — send a test notification to verify."}
                </p>
              )}
            </div>

            {pushEnabled && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={async () => {
                  setPushBusy(true);
                  setPushMessage("");
                  const res = await sendTestPush(lang);
                  setPushMessage(
                    res.ok
                      ? lang === "bn"
                        ? "টেস্ট পুশ পাঠানো হয়েছে! আপনার নোটিফিকেশন দেখুন।"
                        : "Test push sent! Check your notifications."
                      : res.error || "Test push failed."
                  );
                  setPushBusy(false);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-teal/40 bg-brand-teal/15 px-4 py-1.5 text-xs font-semibold text-brand-teal transition hover:bg-brand-teal/25 disabled:opacity-40"
              >
                <FiSend className="h-3.5 w-3.5" />
                <span>{lang === "bn" ? "টেস্ট পুশ পাঠান" : "Send Test Push"}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Language Section */}
      <section className="flex flex-col gap-4 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal ring-1 ring-brand-teal/30">
              <FiGlobe className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-white">{t("settings.section.language")}</h2>
              <p className="text-xs text-slate-400">
                {lang === "bn"
                  ? "ভাষা পরিবর্তন করলে সব কনটেন্ট বাংলায় দেখা যাবে।"
                  : "Switch language to view all content in English or Bangla."}
              </p>
            </div>
          </div>

          <div
            className="grid h-11 w-full grid-cols-2 rounded-xl border border-white/10 bg-brand-deep/85 p-1 sm:w-56"
            role="group"
            aria-label={t("settings.language")}
          >
            <button
              type="button"
              aria-pressed={lang === "en"}
              onClick={() => {
                setLang("en");
                setLocationSavedBadge(true);
                window.setTimeout(() => setLocationSavedBadge(false), 2000);
              }}
              className={`rounded-lg text-xs font-semibold transition ${
                lang === "en"
                  ? "bg-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              English
            </button>
            <button
              type="button"
              aria-pressed={lang === "bn"}
              onClick={() => {
                setLang("bn");
                setLocationSavedBadge(true);
                window.setTimeout(() => setLocationSavedBadge(false), 2000);
              }}
              className={`rounded-lg text-xs font-semibold transition ${
                lang === "bn"
                  ? "bg-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </section>

      {/* Jamaat Times (Optional) */}
      <section className="flex flex-col gap-4 rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {lang === "bn" ? "জামাত সময় (ঐচ্ছিক)" : "Jamaat Times (Optional)"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === "bn"
                ? "আপনার মসজিদের জামাতের সময় দিলে ড্যাশবোর্ডে জামাত কাউন্টডাউন দেখাবে।"
                : "Set your local mosque's congregation times to see Jamaat countdowns on the Dashboard."}
            </p>
          </div>
          {Object.values(settings.jamaatTimes ?? {}).some(Boolean) && (
            <button
              type="button"
              onClick={() => updateAndSaveLocation({ jamaatTimes: {} })}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:border-brand-gold/30 hover:text-white"
            >
              {lang === "bn" ? "সব মুছুন" : "Clear all"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {([
            ["fajr", lang === "bn" ? "ফজর" : "Fajr"],
            ["dhuhr", lang === "bn" ? "যুহর" : "Dhuhr"],
            ["asr", lang === "bn" ? "আসর" : "Asr"],
            ["maghrib", lang === "bn" ? "মাগরিব" : "Maghrib"],
            ["isha", lang === "bn" ? "ইশা" : "Isha"]
          ] as const).map(([key, label]) => (
            <label
              key={key}
              className="flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-slate-300"
            >
              <span>{label}</span>
              <input
                type="time"
                value={settings.jamaatTimes?.[key] ?? ""}
                onChange={(e) => {
                  const nextJamaat = { ...(settings.jamaatTimes ?? {}), [key]: e.target.value };
                  updateAndSaveLocation({ jamaatTimes: nextJamaat });
                }}
                className="h-10 rounded-xl border border-white/10 bg-brand-deep/85 px-2.5 text-xs font-semibold tabular-nums text-white focus:border-brand-gold/50 focus:outline-none"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Install App (PWA) Card */}
      <section className="flex flex-col gap-3 rounded-3xl border border-brand-gold/25 bg-brand-deep/75 p-5 shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-brand-gold/30 bg-brand-gold/15 text-brand-gold">
            <FiSmartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white sm:text-base">
              {lang === "bn" ? "ফোনে অ্যাপ ইনস্টল করুন (PWA)" : "Install R-Ramadhan App (PWA)"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {lang === "bn"
                ? "আগে ইনস্টল পপআপ কেটে দিয়ে থাকলে এখান থেকে যেকোনো সময় হোম স্ক্রিনে অ্যাপ ইনস্টল করতে পারবেন।"
                : "Missed or closed the install popup? Install the full-screen app to your Home Screen anytime from here."}
            </p>
          </div>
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
          className="btn-gold inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition active:scale-95"
        >
          <FiDownload className="h-4 w-4" />
          <span>{lang === "bn" ? "অ্যাপ ইনস্টল করুন" : "Install App"}</span>
        </button>
      </section>

      {/* Auto-save Footer & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-brand-deep/50 px-4 py-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <FiCheck className="h-4 w-4 text-brand-teal" />
          {lang === "bn"
            ? "সব পরিবর্তন আপনার ডিভাইসে স্বয়ংক্রিয়ভাবে সেভ হয়।"
            : "All changes are saved automatically on this device."}
        </span>
        {dirty && (
          <button
            type="button"
            onClick={handleSave}
            className="btn-gold rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider"
          >
            {lang === "bn" ? "সেভ করুন" : "Save"}
          </button>
        )}
      </div>

      {statusKey ? <p className="text-sm text-brand-gold">{t(statusKey)}</p> : null}
    </main>
  );
}
