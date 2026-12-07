"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FiSearch } from "react-icons/fi";
import { createClient, linkGoogleIdentity } from "../../lib/supabase/client";
import { CITY_OPTIONS } from "../../lib/cities";
import { AppSettings, defaultSettings, loadSettings, saveSettings } from "../../lib/settings";
import { useLang } from "../../lib/i18n";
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
  const [locationResults, setLocationResults] = useState<GeocodedLocation[]>([]);
  const [locationStatusKey, setLocationStatusKey] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const suppressNextLocationSearch = useRef(false);
  const [isAnonymousUser, setIsAnonymousUser] = useState<boolean | null>(null);
  const [accountStatusKey, setAccountStatusKey] = useState("");

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setIsAnonymousUser(data.session?.user.is_anonymous ?? null);
    }).catch(() => {
      if (active) setIsAnonymousUser(null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setIsAnonymousUser(session?.user.is_anonymous ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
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

  const handleGoogleLink = async () => {
    setAccountStatusKey("");
    const { error } = await linkGoogleIdentity();
    if (error) setAccountStatusKey("settings.account.linkFailed");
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
        update({
          lat: latitude,
          lon: longitude,
          useGPS: true,
          city: undefined,
          locationLabel: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
        });
        try {
          const location = await reverseGeocodeLocation(latitude, longitude, lang);
          update({ city: getLocationCity(location), locationLabel: getLocationLabel(location) });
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
    update({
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
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-5 px-4 py-10 sm:gap-6 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl">{t("settings.title")}</h1>
        <p className="text-slate-300">{t("settings.subtitle")}</p>
      </header>

      <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-white">{t("settings.section.location")}</h2>
          <p className="mt-1 text-sm text-slate-400">{t("settings.section.locationSubtitle")}</p>
        </div>
        <div className="rounded-xl border border-white/5 bg-black/10 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase text-slate-400">{t("settings.currentLocation")}</p>
            <span className="rounded-full bg-brand-gold/10 px-2.5 py-1 text-[10px] font-medium text-brand-sand">
              {settings.useGPS ? t("settings.gpsMode") : t("settings.manualMode")}
            </span>
          </div>
          <p className="mt-1 break-words font-medium text-white">{currentLocationLabel}</p>
          {coordinatesLabel && (
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {t("settings.coordinates")}: {coordinatesLabel}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">{t("settings.useGps")}</p>
            <p className="text-sm text-slate-400">{t("settings.gpsHint")}</p>
          </div>
          <button
            type="button"
            onClick={() => update({ useGPS: !settings.useGPS })}
            className={`relative inline-flex h-7 w-14 items-center rounded-full border px-1 transition ${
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

        <button
          type="button"
          onClick={handleGPS}
          className="w-full rounded-xl border border-brand-teal/40 bg-brand-teal/10 px-4 py-3 text-sm font-medium text-brand-teal transition hover:bg-brand-teal/15 sm:w-fit"
        >
          {t("settings.detect")}
        </button>

        <form onSubmit={handleLocationSearch} className="flex flex-col gap-3">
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
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/10 bg-brand-night px-4 py-3 text-slate-200 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-brand-teal/40 bg-brand-teal/10 px-5 py-3 text-sm font-medium text-brand-teal transition hover:bg-brand-teal/15 disabled:opacity-50"
            >
              <FiSearch className="h-4 w-4" />
              {isSearching ? t("settings.location.searching") : t("settings.location.search")}
            </button>
          </div>
          {locationStatusKey && (
            <p role="status" className="text-sm text-brand-sand">{t(locationStatusKey)}</p>
          )}
          {locationResults.length > 0 && (
            <div className="flex flex-col gap-2" role="list" aria-label={t("settings.location.results")}>
              {locationResults.map((location) => {
                const label = getLocationLabel(location);
                return (
                  <button
                    key={location.place_id}
                    type="button"
                    onClick={() => selectLocation(location)}
                    className="flex min-h-14 flex-col items-start gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-brand-teal/30 hover:bg-brand-teal/5"
                  >
                    <span className="font-medium text-white">{label}</span>
                    {location.display_name !== label && (
                      <span className="text-xs leading-relaxed text-slate-400">{location.display_name}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="w-fit text-xs text-slate-500 underline decoration-slate-700 underline-offset-2"
          >
            {t("settings.location.attribution")}
          </a>
          <p className="text-[11px] leading-relaxed text-slate-500">
            {t("settings.location.providerNote")} {" "}
            <a
              href="https://photon.komoot.io/"
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 underline decoration-slate-700 underline-offset-2"
            >
              {t("settings.location.policyLink")}
            </a>
          </p>
        </form>

        <div className="border-t border-white/10 pt-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="manual-city" className="text-sm font-medium text-slate-200">{t("settings.manualCity")}</label>
          <p className="text-xs leading-relaxed text-slate-400">{t("settings.cityHelp")}</p>
          <select
            id="manual-city"
            value={settings.city ?? ""}
            onChange={(e) => {
              const city = CITY_OPTIONS.find((item) => item.name === e.target.value);
              update({
                city: city?.name,
                locationLabel: city ? `${city.name}, ${city.country}` : undefined,
                lat: city?.lat,
                lon: city?.lon,
                useGPS: false
              });
              if (city) suppressNextLocationSearch.current = true;
              setLocationQuery(city ? `${city.name}, ${city.country}` : "");
              setLocationResults([]);
              setLocationStatusKey(city ? "settings.location.selected" : "");
            }}
            className="min-h-12 rounded-xl border border-white/10 bg-brand-night px-4 py-3 text-slate-200"
          >
            <option value="">{lang === "bn" ? "শহর নির্বাচন করুন" : "Select city"}</option>
            {CITY_OPTIONS.map((city) => (
              <option key={city.name} value={city.name}>
                {city.name}, {city.country}
              </option>
            ))}
          </select>
        </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">{t("settings.section.prayer")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <label htmlFor="settings-school" className="text-sm text-slate-300">{t("settings.mazhab")}</label>
          <select
            id="settings-school"
            value={settings.school}
            onChange={(e) => update({ school: Number(e.target.value) as 0 | 1 })}
            className="min-h-12 rounded-xl border border-white/10 bg-brand-night px-4 py-3 text-slate-200"
          >
            <option value={0}>{lang === "bn" ? "শাফই" : "Shafi’i"}</option>
            <option value={1}>{lang === "bn" ? "হানাফি" : "Hanafi"}</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="reminder-offset" className="text-sm text-slate-300">{t("settings.reminderOffset")}</label>
          <input
            id="reminder-offset"
            type="number"
            min={5}
            max={60}
            value={settings.reminderOffsetMin}
            onChange={(e) => update({ reminderOffsetMin: Number(e.target.value) })}
            className="min-h-12 rounded-xl border border-white/10 bg-brand-night px-4 py-3 text-slate-200"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="imsak-offset" className="text-sm text-slate-300">{t("settings.imsakOffset")}</label>
          <input
            id="imsak-offset"
            type="number"
            min={0}
            max={60}
            value={settings.imsakOffsetMin}
            onChange={(e) => update({ imsakOffsetMin: Number(e.target.value) })}
            className="min-h-12 rounded-xl border border-white/10 bg-brand-night px-4 py-3 text-slate-200"
          />
        </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-white">{t("settings.section.language")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="text-sm text-slate-300">{t("settings.language")}</span>
            <div
              className="grid h-12 grid-cols-2 rounded-xl border border-white/10 bg-brand-night p-1"
              role="group"
              aria-label={t("settings.language")}
            >
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => {
                  setLang("en");
                  setDirty(true);
                }}
                className={`rounded-lg text-sm font-medium transition ${lang === "en"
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
                  setDirty(true);
                }}
                className={`rounded-lg text-sm font-medium transition ${lang === "bn"
                  ? "bg-brand-gold text-brand-deep shadow-sm"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
              >
                বাংলা
              </button>
            </div>
          </div>
          <div className="flex items-center text-sm text-slate-400">
            {lang === "bn"
              ? "ভাষা পরিবর্তন করলে সব কনটেন্ট বাংলায় দেখা যাবে।"
              : "Switch language to view all content in Bangla or English."}
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <h2 className="mb-4 text-sm uppercase tracking-[0.2em] text-brand-sand">
          {lang === "bn" ? "জামাত সময় (ঐচ্ছিক)" : "Jamaat Times (Optional)"}
        </h2>
        <div className="grid gap-4 md:grid-cols-5">
          {([
            ["fajr", lang === "bn" ? "ফজর" : "Fajr"],
            ["dhuhr", lang === "bn" ? "যুহর" : "Dhuhr"],
            ["asr", lang === "bn" ? "আসর" : "Asr"],
            ["maghrib", lang === "bn" ? "মাগরিব" : "Maghrib"],
            ["isha", lang === "bn" ? "ইশা" : "Isha"]
          ] as const).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-2 text-sm text-slate-300">
              {label}
              <input
                type="time"
                value={settings.jamaatTimes?.[key] ?? ""}
                onChange={(e) => updateJamaat(key, e.target.value)}
                className="rounded-xl border border-white/10 bg-brand-night px-3 py-2 text-slate-200"
              />
            </label>
          ))}
        </div>
      </section>

      {isAnonymousUser && (
        <section className="rounded-2xl border border-brand-teal/20 bg-brand-teal/5 p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-white">{t("settings.account.title")}</h2>
          <p className="mt-1 text-sm text-slate-400">{t("settings.account.subtitle")}</p>
          <button
            type="button"
            onClick={handleGoogleLink}
            className="mt-4 min-h-11 w-full rounded-xl border border-brand-teal/40 bg-brand-teal/10 px-4 py-3 text-sm font-medium text-brand-teal transition hover:bg-brand-teal/15 sm:w-fit"
          >
            {t("settings.account.google")}
          </button>
          {accountStatusKey && <p role="status" className="mt-3 text-sm text-rose-300">{t(accountStatusKey)}</p>}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          className="btn-gold w-full rounded-xl px-6 py-3 text-sm font-semibold disabled:opacity-40 sm:w-fit"
          disabled={!dirty}
        >
          {lang === "bn" ? "সেটিংস সেভ করুন" : "Save Settings"}
        </button>
        {dirty ? (
          <span className="text-xs uppercase tracking-[0.2em] text-brand-sand">
            {lang === "bn" ? "আনসেভড পরিবর্তন আছে" : "Unsaved changes"}
          </span>
        ) : null}
      </div>

      {statusKey ? <p className="text-sm text-brand-gold">{t(statusKey)}</p> : null}
    </main>
  );
}
