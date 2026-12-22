"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import HeroCompanionPanel from "./HeroCompanionPanel";
import ScrollReveal from "./ScrollReveal";
import {
  FiBookOpen,
  FiCalendar,
  FiChevronRight,
  FiCompass,
  FiGift,
  FiHeart,
  FiMapPin,
  FiMoon,
  FiNavigation,
  FiPlus,
  FiSmartphone,
  FiSun,
  FiSunrise,
  FiSunset
} from "react-icons/fi";
import { applyPrayerAdjustment, fetchPrayerTimes, toLocalDateTime, formatTo12Hour, shiftTime, type PrayerTimes } from "../lib/prayerTime";
import { scheduleIftarReminder, cancelReminder, getReminderStatus, restoreReminder } from "../lib/notifications";
import { getActivePushSubscription, isPushSupported, subscribeToPush } from "../lib/pushClient";
import { loadJSON, saveJSON } from "../lib/storage";
import { loadOfflineJSON, saveOfflineJSON } from "../lib/offlineData";
import { AppSettings, defaultSettings, loadSettings, saveSettings } from "../lib/settings";
import { fetchHijriCalendar, getRamadanCalendarCacheKey, getUpcomingRamadanHijriYear, type RamadanDay } from "../lib/hijriCalendar";
import PermissionModal from "./PermissionModal";
import { useLang } from "../lib/i18n";
import { toBanglaDigits, translateWeekday } from "../lib/i18n-utils";
import { getLocationLabel, reverseGeocodeLocation } from "../lib/geocoding";

type CachePayload = {
  today: PrayerTimes;
  tomorrow: PrayerTimes;
  updatedAt: string;
  school: 0 | 1;
  lat?: number;
  lon?: number;
};

const CACHE_KEY = "rramadhan_prayer_cache_v1";
const REMINDER_KEY = "rramadhan_reminder_set";
const fallbackTimes: PrayerTimes = {
  Fajr: "05:00",
  Maghrib: "18:00"
};

function isToday(dateStr: string) {
  const [day, month, year] = dateStr.split("-").map(Number);
  if (!day || !month || !year) return false;
  const today = new Date();
  return (
    today.getDate() === day &&
    today.getMonth() + 1 === month &&
    today.getFullYear() === year
  );
}

export default function HomeClient() {
  const { t, lang } = useLang();
  const [mounted, setMounted] = useState(false);
  const [todayTimes, setTodayTimes] = useState<PrayerTimes>(fallbackTimes);
  const [tomorrowTimes, setTomorrowTimes] = useState<PrayerTimes>(fallbackTimes);
  const [statusKey, setStatusKey] = useState("status.loadingPrayer");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [school, setSchool] = useState<0 | 1>(0);
  const [reminderOffset, setReminderOffset] = useState<number>(10);
  const [imsakOffset, setImsakOffset] = useState<number>(10);
  const [prayerAdjust, setPrayerAdjust] = useState<number>(0);
  const [reminderMinutes, setReminderMinutes] = useState<number>(15);
  const [useGPS, setUseGPS] = useState<boolean>(true);
  const [manualCoords, setManualCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [ramadanDays, setRamadanDays] = useState<RamadanDay[]>([]);
  const [ramadanStatusKey, setRamadanStatusKey] = useState<string>("ramadan.status.loading");
  const [locationModeKey, setLocationModeKey] = useState<string>("ramadan.loc.default");
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [reminderSet, setReminderSet] = useState<boolean>(false);
  const [reminderInfo, setReminderInfo] = useState<string>("");
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionType, setPermissionType] = useState<"location" | "notification" | "location_denied" | "notification_denied">("location");

  useEffect(() => {
    setMounted(true);
    const cached = loadJSON<CachePayload>(CACHE_KEY);
    const activeStatus = getReminderStatus();
    if (activeStatus.isActive && activeStatus.scheduledFor) {
      setReminderSet(true);
      const timeStr = new Date(activeStatus.scheduledFor).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
      });
      setReminderInfo(timeStr);
    } else {
      setReminderSet(false);
      saveJSON(REMINDER_KEY, false);
    }

    const settings = loadSettings();
    setSchool(settings.school ?? defaultSettings.school);
    setReminderOffset(settings.reminderOffsetMin ?? defaultSettings.reminderOffsetMin);
    setImsakOffset(settings.imsakOffsetMin ?? defaultSettings.imsakOffsetMin);
    setPrayerAdjust(settings.prayerAdjustMin ?? defaultSettings.prayerAdjustMin);
    setUseGPS(settings.useGPS ?? defaultSettings.useGPS);
    setLocationLabel(settings.locationLabel || settings.city || "");
    if (settings.lat && settings.lon) {
      setLocationModeKey(settings.useGPS ? "ramadan.loc.gps" : "ramadan.loc.manual");
    }

    if (settings.lat && settings.lon) {
      setManualCoords({ lat: settings.lat, lon: settings.lon });
    }

    if (cached) {
      setTodayTimes(cached.today);
      setTomorrowTimes(cached.tomorrow);
      setLastUpdated(cached.updatedAt);
    }
  }, []);

  // Data Fetching & Permission Effect
  useEffect(() => {
    if (!mounted) return;

    // Initial check for manual coords or offline status
    if (!navigator.onLine) {
      setStatusKey("status.offline");
      return;
    }

    if (!useGPS && manualCoords) {
      setStatusKey("status.usingCity");
      setCoords({ lat: manualCoords.lat, lon: manualCoords.lon });
      fetchWithCoords(manualCoords.lat, manualCoords.lon);
      return;
    }

    if (!navigator.geolocation) {
      if (manualCoords) {
        setStatusKey("status.usingCity");
        setCoords({ lat: manualCoords.lat, lon: manualCoords.lon });
        fetchWithCoords(manualCoords.lat, manualCoords.lon);
        return;
      }
      setStatusKey("status.locationUnavailable");
      fetchWithCoords(23.8103, 90.4125);
      return;
    }

    const fallbackToManualOrDefault = () => {
      if (manualCoords) {
        setStatusKey("status.usingCity");
        setCoords({ lat: manualCoords.lat, lon: manualCoords.lon });
        fetchWithCoords(manualCoords.lat, manualCoords.lon);
        return;
      }
      setStatusKey("status.locationUnavailable");
      fetchWithCoords(23.8103, 90.4125);
    };

    // Permissions API is not consistently available across browsers.
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((result) => {
          if (result.state === "granted") {
            requestLocation();
          } else if (result.state === "prompt") {
            setPermissionType("location");
            setShowPermissionModal(true);
            if (manualCoords) {
              setStatusKey("status.usingCity");
              setCoords({ lat: manualCoords.lat, lon: manualCoords.lon });
              fetchWithCoords(manualCoords.lat, manualCoords.lon);
            } else {
              fetchWithCoords(23.8103, 90.4125);
            }
          } else {
            setStatusKey("status.permissionDenied");
            fallbackToManualOrDefault();
          }
        })
        .catch(() => {
          requestLocation();
        });
    } else {
      requestLocation();
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school, useGPS, manualCoords, mounted]);

  const fetchWithCoords = async (latitude: number, longitude: number) => {
    try {
      const today = new Date();
      const tomorrow = new Date();
      tomorrow.setDate(today.getDate() + 1);

      const [todayResp, tomorrowResp] = await Promise.all([
        fetchPrayerTimes(latitude, longitude, today, school),
        fetchPrayerTimes(latitude, longitude, tomorrow, school)
      ]);

      setTodayTimes(todayResp.timings);
      setTomorrowTimes(tomorrowResp.timings);

      const updatedAt = new Date().toISOString();
      setLastUpdated(updatedAt);
      setStatusKey("status.updated");

      saveJSON(CACHE_KEY, {
        today: todayResp.timings,
        tomorrow: tomorrowResp.timings,
        updatedAt,
        school,
        lat: latitude,
        lon: longitude
      });
    } catch (error) {
      setStatusKey("status.updateFailed");
    }
  };

  const requestLocation = () => {
    setStatusKey("status.detecting");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        setCoords({ lat, lon });
        setLocationModeKey("ramadan.loc.gps");

        // Persist to settings so other pages can use it
        const settings = loadSettings();
        if (settings.useGPS) {
          saveSettings({ ...settings, lat, lon, city: undefined, locationLabel: undefined });
        }

        try {
          const location = await reverseGeocodeLocation(lat, lon, lang);
          const label = getLocationLabel(location);
          setLocationLabel(label);
          const latestSettings = loadSettings();
          if (latestSettings.useGPS) {
            saveSettings({ ...latestSettings, lat, lon, city: location.address?.city ?? location.name, locationLabel: label });
          }
        } catch {
          setLocationLabel(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
        }

        fetchWithCoords(lat, lon);
      },
      () => {
        setStatusKey("status.permissionDenied");
        if (manualCoords) {
          setStatusKey("status.usingCity");
          setCoords({ lat: manualCoords.lat, lon: manualCoords.lon });
          fetchWithCoords(manualCoords.lat, manualCoords.lon);
          return;
        }
        fetchWithCoords(23.8103, 90.4125);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  };

  useEffect(() => {
    let cancelled = false;
    const hijriYear = getUpcomingRamadanHijriYear();
    const settings = loadSettings();
    const activeCoords = coords ?? (settings.lat !== undefined && settings.lon !== undefined
      ? { lat: settings.lat, lon: settings.lon }
      : { lat: 23.8103, lon: 90.4125 });
    const locationMode = settings.lat !== undefined && settings.lon !== undefined
      ? (settings.useGPS ? "ramadan.loc.gps" : "ramadan.loc.manual")
      : "ramadan.loc.default";
    const cacheKey = getRamadanCalendarCacheKey(hijriYear, activeCoords.lat, activeCoords.lon, school, -1);
    setLocationModeKey(locationMode);

    const loadCalendar = async () => {
      const localCache = loadJSON<RamadanDay[]>(cacheKey);
      const cached = localCache?.length ? localCache : await loadOfflineJSON<RamadanDay[]>(cacheKey);
      if (cancelled) return;
      if (cached?.length) {
        setRamadanDays(cached);
        setRamadanStatusKey("ramadan.status.offlineCache");
      }

      if (!navigator.onLine) {
        if (!cached?.length) setRamadanStatusKey("ramadan.status.offline");
        return;
      }

      try {
        const data = await fetchHijriCalendar({
          latitude: activeCoords.lat,
          longitude: activeCoords.lon,
          hijriYear,
          hijriMonth: 9,
          school,
          adjustment: -1
        });
        if (cancelled) return;
        setRamadanDays(data);
        setRamadanStatusKey("ramadan.status.updated");
        saveJSON(cacheKey, data);
        void saveOfflineJSON(cacheKey, data);
      } catch {
        if (!cancelled && !cached?.length) setRamadanStatusKey("ramadan.status.failed");
      }
    };

    void loadCalendar();
    return () => {
      cancelled = true;
    };
  }, [coords, school]);

  // Sync prayer times with Ramadan Calendar if available
  useEffect(() => {
    if (ramadanDays.length === 0) return;

    const today = new Date();
    const todayStr = `${String(today.getDate()).padStart(2, "0")}-${String(today.getMonth() + 1).padStart(2, "0")}-${today.getFullYear()}`;
    const ramadanToday = ramadanDays.find((d) => d.gregorianDate === todayStr);

    if (ramadanToday) {
      setTodayTimes((prev) => ({
        ...prev,
        Fajr: ramadanToday.fajr,
        Maghrib: ramadanToday.maghrib
      }));
    }

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = `${String(tomorrow.getDate()).padStart(2, "0")}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${tomorrow.getFullYear()}`;
    const ramadanTomorrow = ramadanDays.find((d) => d.gregorianDate === tomorrowStr);

    if (ramadanTomorrow) {
      setTomorrowTimes((prev) => ({
        ...prev,
        Fajr: ramadanTomorrow.fajr,
        Maghrib: ramadanTomorrow.maghrib
      }));
    }
  }, [ramadanDays]);

  const adjustedTodayTimes = useMemo(
    () => applyPrayerAdjustment(todayTimes, prayerAdjust),
    [todayTimes, prayerAdjust]
  );

  const adjustedTomorrowTimes = useMemo(
    () => applyPrayerAdjustment(tomorrowTimes, prayerAdjust),
    [tomorrowTimes, prayerAdjust]
  );

  const { countdownTarget, countdownLabelKey } = useMemo(() => {
    const now = new Date();
    const today = new Date();

    // 1. Check if it's before today's Sehri last time (Imsak)
    const todaySehri = toLocalDateTime(today, shiftTime(adjustedTodayTimes.Fajr, -imsakOffset));
    if (now.getTime() < todaySehri.getTime()) {
      return {
        countdownTarget: todaySehri.toISOString(),
        countdownLabelKey: "countdown.nextSehri"
      };
    }

    // 2. Check if it's before Today's Iftar (Maghrib)
    const todayMaghrib = toLocalDateTime(today, adjustedTodayTimes.Maghrib);
    if (now.getTime() < todayMaghrib.getTime()) {
      return {
        countdownTarget: todayMaghrib.toISOString(),
        countdownLabelKey: "countdown.nextIftar"
      };
    }

    // 3. Otherwise, it's after Iftar, target is Tomorrow's Sehri
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowSehri = toLocalDateTime(tomorrow, shiftTime(adjustedTomorrowTimes.Fajr, -imsakOffset));
    return {
      countdownTarget: tomorrowSehri.toISOString(),
      countdownLabelKey: "countdown.nextSehri"
    };
  }, [adjustedTodayTimes, adjustedTomorrowTimes, imsakOffset]);

  useEffect(() => {
    if (!mounted || !adjustedTodayTimes.Maghrib) return;
    const status = getReminderStatus();
    if (status.isActive) {
      void restoreReminder(
        adjustedTodayTimes.Maghrib,
        lang,
        reminderOffset,
        adjustedTomorrowTimes.Maghrib
      );
    }
  }, [mounted, adjustedTodayTimes.Maghrib, adjustedTomorrowTimes.Maghrib, reminderOffset, lang]);

  // Auto-subscribe to VAPID background push when permission is already granted,
  // or gently prompt first-time visitors once on Home so they don't have to hunt in Settings.
  useEffect(() => {
    if (!mounted || !isPushSupported()) return;
    const settings = loadSettings();
    if (settings.iftarAlertEnabled === false) return;

    if (Notification.permission === "granted") {
      getActivePushSubscription().then((sub) => {
        if (!sub) {
          void subscribeToPush(settings, lang);
        }
      });
      return;
    }

    if (Notification.permission === "default") {
      const alreadyPrompted = loadJSON<boolean>("rramadhan_push_auto_prompted");
      if (!alreadyPrompted) {
        const timer = window.setTimeout(() => {
          setShowPermissionModal((currentlyOpen) => {
            if (currentlyOpen) return true;
            setPermissionType("notification");
            saveJSON("rramadhan_push_auto_prompted", true);
            return true;
          });
        }, 4000);
        return () => window.clearTimeout(timer);
      }
    }
  }, [mounted, lang]);

  const handleReminder = async () => {
    if (reminderSet) {
      cancelReminder();
      setReminderSet(false);
      setReminderInfo("");
      saveJSON(REMINDER_KEY, false);
      return;
    }

    if (typeof Notification === "undefined") {
      setReminderInfo(t("reminder.unsupported"));
      return;
    }

    if (Notification.permission === "granted") {
      await scheduleReminder();
    } else if (Notification.permission === "default") {
      setPermissionType("notification");
      setShowPermissionModal(true);
    } else {
      setPermissionType("notification_denied");
      setShowPermissionModal(true);
    }
  };

  const scheduleReminder = async () => {
    const iftarTime = adjustedTodayTimes.Maghrib || "18:00";
    const result = await scheduleIftarReminder(
      iftarTime,
      lang,
      reminderOffset,
      adjustedTomorrowTimes.Maghrib,
      true
    );

    if (result.success && result.scheduledFor) {
      setReminderSet(true);
      saveJSON(REMINDER_KEY, true);
      const currentSettings = loadSettings();
      if (currentSettings.iftarAlertEnabled === false) {
        saveSettings({ ...currentSettings, iftarAlertEnabled: true });
      }
      if (isPushSupported()) {
        void subscribeToPush(currentSettings, lang);
      }
      const timeStr = new Date(result.scheduledFor).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit"
      });
      setReminderInfo(
        result.isTomorrow
          ? `${lang === "bn" ? "আগামীকাল" : "Tomorrow"} • ${timeStr}`
          : timeStr
      );
    } else if (result.reason === "denied") {
      setPermissionType("notification_denied");
      setShowPermissionModal(true);
    } else if (result.reason === "unsupported") {
      setReminderInfo(t("reminder.unsupported"));
    }
  };

  const handlePermissionConfirm = () => {
    setShowPermissionModal(false);

    if (permissionType === "location") {
      requestLocation();
    } else if (permissionType === "notification") {
      scheduleReminder();
    }
    // For denied states, the modal just closes (it acts as an info dialog)
  };

  const hijriDateLabel = useMemo(() => {
    if (!mounted) return "";
    try {
      const locale = lang === "bn" ? "bn-BD-u-ca-islamic-umalqura" : "en-US-u-ca-islamic-umalqura";
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
    } catch {
      return "";
    }
  }, [mounted, lang]);

  return (
    <section className="flex flex-col gap-8">
      {/* Enhanced 3D Hero Section */}
      <div className="relative overflow-hidden rounded-[2rem] border border-brand-gold/25 bg-gradient-to-br from-[#0d2e2b]/90 via-brand-deep/95 to-[#041413] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.12)] backdrop-blur-xl sm:rounded-[2.5rem] sm:p-10 lg:p-12">
        <div className="hero-moon opacity-25 lg:opacity-35" />
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-brand-teal/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-1/4 h-64 w-64 rounded-full bg-brand-gold/10 blur-3xl" />

        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-10">
          <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-brand-sand sm:gap-3">
                <Image
                  src="/assets/ramadhan-logo-v2.png"
                  alt=""
                  width={192}
                  height={192}
                  className="h-6 w-6 shrink-0 object-contain sm:h-8 sm:w-8"
                />
                <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.35em] sm:text-sm sm:tracking-[0.5em]">
                  {t("home.brand")}
                </span>
              </div>
              {hijriDateLabel && (
                <span className="rounded-full border border-brand-gold/25 bg-brand-gold/10 px-3 py-1 text-[11px] font-medium text-brand-sand">
                  {hijriDateLabel}
                </span>
              )}
            </div>

            <h2 className="max-w-2xl font-display text-3xl leading-tight text-white sm:text-5xl lg:text-6xl">
              {t("home.title")}
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-slate-300 sm:text-lg">{t("home.subtitle")}</p>

            <Link
              href="/settings"
              className="group relative flex w-full items-center gap-3.5 rounded-2xl border border-brand-gold/30 bg-gradient-to-r from-brand-emerald/75 via-brand-deep/85 to-brand-emerald/60 py-2.5 pl-3 pr-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-gold/60 hover:shadow-[0_0_24px_rgba(227,193,122,0.18)] sm:w-fit sm:max-w-full"
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold ring-1 ring-brand-gold/35 transition-transform duration-300 group-hover:scale-105">
                <FiMapPin className="h-4 w-4" />
                {locationModeKey === "ramadan.loc.gps" && (
                  <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-teal opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-teal ring-2 ring-brand-deep" />
                  </span>
                )}
              </span>

              <span className="min-w-0 flex-1 pr-1">
                <span className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-brand-sand/85">
                  <span>{t(locationModeKey)}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs font-semibold text-white sm:max-w-xs sm:text-sm">
                  {locationLabel || t("home.location.detect")}
                </span>
              </span>

              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition-all duration-300 group-hover:border-brand-gold/40 group-hover:bg-brand-gold/15 group-hover:text-brand-gold">
                <FiChevronRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
              </span>
            </Link>

            <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:gap-4">
              <Link href="/calendar" className="w-full sm:w-auto">
                <button className="btn-gold w-full whitespace-nowrap rounded-full px-4 py-3 text-[11px] font-bold uppercase tracking-[0.14em] transition-all hover:scale-105 active:scale-95 sm:w-auto sm:min-w-[165px] sm:px-7 sm:py-3.5 sm:text-xs sm:tracking-[0.18em]">
                  {t("home.explore")}
                </button>
              </Link>
              <Link href="/dashboard" className="w-full sm:w-auto">
                <button className="w-full whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-all hover:bg-white/10 sm:w-auto sm:min-w-[165px] sm:px-7 sm:py-3.5 sm:text-xs sm:tracking-[0.18em]">
                  {t("home.start")}
                </button>
              </Link>
            </div>

            {/* Mobile Horizontal Quick Feature Strip */}
            <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 lg:hidden">
              {[
                { href: "/iftar", icon: FiGift, label: lang === "bn" ? "ইফতার হাব" : "Iftar Hub", accent: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200" },
                { href: "/widget", icon: FiSmartphone, label: lang === "bn" ? "উইজেট" : "Widgets", accent: "border-brand-gold/35 bg-brand-gold/15 text-brand-gold" },
                { href: "/calendar", icon: FiCalendar, label: lang === "bn" ? "ক্যালেন্ডার" : "Calendar", accent: "border-white/15 bg-white/5 text-slate-200" },
                { href: "/quran", icon: FiBookOpen, label: lang === "bn" ? "কুরআন" : "Quran", accent: "border-white/15 bg-white/5 text-slate-200" },
                { href: "/tasbih", icon: FiSun, label: lang === "bn" ? "তাসবিহ" : "Tasbih", accent: "border-white/15 bg-white/5 text-slate-200" },
                { href: "/duas", icon: FiHeart, label: lang === "bn" ? "দোয়া" : "Duas", accent: "border-white/15 bg-white/5 text-slate-200" },
                { href: "/qibla", icon: FiCompass, label: lang === "bn" ? "কিবলা" : "Qibla", accent: "border-white/15 bg-white/5 text-slate-200" }
              ].map((pill) => {
                const PIcon = pill.icon;
                return (
                  <Link
                    key={pill.href}
                    href={pill.href}
                    className={`inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${pill.accent}`}
                  >
                    <PIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{pill.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <HeroCompanionPanel
            todayTimes={adjustedTodayTimes}
            countdownTarget={countdownTarget}
            countdownLabelKey={countdownLabelKey}
            mounted={mounted}
            reminderSet={reminderSet}
            onToggleReminder={handleReminder}
            reminderInfo={reminderInfo}
            statusLine={`${t(statusKey)}${
              lastUpdated
                ? ` • ${t("status.lastUpdated")} ${new Date(lastUpdated).toLocaleTimeString()}`
                : ""
            }`}
          />
        </div>

        {/* Bottom Glass Metrics & Spotlight Bar */}
        <div className="relative z-10 mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 sm:mt-8 sm:gap-3 sm:pt-5 lg:grid-cols-[1fr_1fr_1fr_1.4fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-md sm:px-4 sm:py-3 sm:text-left">
            <p className="font-display text-base font-bold text-brand-gold sm:text-2xl">
              {lang === "bn" ? "৬৪ জেলা" : "64 Districts"}
            </p>
            <p className="truncate text-[9px] text-slate-300 sm:text-[11px]">
              {lang === "bn" ? "IFB ২০২৭ সূচি" : "IFB 2027 Times"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-md sm:px-4 sm:py-3 sm:text-left">
            <p className="font-display text-base font-bold text-white sm:text-2xl">
              {lang === "bn" ? "১০+ উইজেট" : "10+ Widgets"}
            </p>
            <p className="truncate text-[9px] text-slate-300 sm:text-[11px]">
              {lang === "bn" ? "হোম ও ক্যালেন্ডার" : "Home & Calendar"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-2.5 text-center backdrop-blur-md sm:px-4 sm:py-3 sm:text-left">
            <p className="font-display text-base font-bold text-brand-teal sm:text-2xl">
              {lang === "bn" ? "১০০% ফ্রি" : "100% Free"}
            </p>
            <p className="truncate text-[9px] text-slate-300 sm:text-[11px]">
              {lang === "bn" ? "অ্যাড-ফ্রি ও অফলাইন" : "No Ads • Offline"}
            </p>
          </div>
          <Link
            href="/widget"
            className="group col-span-3 flex items-center justify-between gap-3 rounded-2xl border border-brand-gold/30 bg-gradient-to-r from-brand-gold/15 via-brand-emerald/35 to-brand-deep/80 px-4 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-gold/60 sm:py-3 lg:col-span-1"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-gold/40 bg-brand-gold/15 text-brand-gold sm:h-10 sm:w-10">
                <FiSmartphone className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-white">
                  {lang === "bn" ? "১০-ইন-১ ফোন উইজেট" : "10-in-1 Phone Widgets"}
                </p>
                <p className="text-[11px] text-brand-sand/85">
                  {lang === "bn" ? "হোম স্ক্রিন ও ক্যালেন্ডারে নিন" : "Pin to Home & Calendar"}
                </p>
              </div>
            </div>
            <FiChevronRight className="h-4 w-4 text-brand-gold transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* 3D Perspective Feature Showcase Strip (Desktop) */}
      <ScrollReveal delayMs={60} className="hidden lg:block">
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-brand-gold">
              {lang === "bn" ? "ইন্টারেক্টিভ ৩ডি এক্সপ্লোর" : "Interactive 3D Showcase"}
            </p>
            <Link
              href="/dashboard"
              className="text-xs font-semibold text-brand-teal hover:underline"
            >
              {lang === "bn" ? "সব ফিচার দেখুন →" : "All Features →"}
            </Link>
          </div>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
            {[
              {
                href: "/calendar",
                icon: FiCalendar,
                tag: lang === "bn" ? "২০২৭ সূচি" : "2027 Times",
                title: lang === "bn" ? "৬৪ জেলার ক্যালেন্ডার" : "64-District Calendar",
                desc: lang === "bn" ? "চাঁদ দেখা অ্যাডজাস্টমেন্টসহ" : "With moon-sighting adjust",
                accent: "from-brand-gold/20 to-brand-deep/90 border-brand-gold/30 text-brand-gold",
                tilt: "lg:-rotate-2"
              },
              {
                href: "/iftar",
                icon: FiGift,
                tag: lang === "bn" ? "লাইভ ম্যাপ" : "Live Map",
                title: lang === "bn" ? "ফ্রি ইফতার হাব" : "Free Iftar Hub",
                desc: lang === "bn" ? "আশেপাশের ইফতার খুঁজুন" : "Share & find nearby spots",
                accent: "from-emerald-500/20 to-brand-deep/90 border-emerald-400/30 text-emerald-300",
                tilt: "lg:-rotate-1"
              },
              {
                href: "/widget",
                icon: FiSmartphone,
                tag: lang === "bn" ? "উইজেট" : "Widgets",
                title: lang === "bn" ? "১০-ইন-১ ফোন উইজেট" : "Phone Widgets",
                desc: lang === "bn" ? "iOS, ক্যালেন্ডার ও PNG" : "iOS, 1-Tap Cal & PNG",
                accent: "from-brand-teal/20 to-brand-deep/90 border-brand-teal/35 text-brand-teal",
                tilt: "lg:rotate-0 lg:-translate-y-1"
              },
              {
                href: "/quran",
                icon: FiBookOpen,
                tag: lang === "bn" ? "অডিওসহ" : "With Audio",
                title: lang === "bn" ? "আল-কুরআন" : "Al-Quran",
                desc: lang === "bn" ? "বাংলা ও ইংরেজি অর্থসহ" : "114 Surahs & Recitation",
                accent: "from-sky-500/20 to-brand-deep/90 border-sky-400/30 text-sky-300",
                tilt: "lg:rotate-1"
              },
              {
                href: "/tasbih",
                icon: FiSun,
                tag: lang === "bn" ? "যিকির ও কিবলা" : "Dhikr & Qibla",
                title: lang === "bn" ? "তাসবিহ ও কিবলা" : "Tasbih & Qibla",
                desc: lang === "bn" ? "ডিজিটাল কাউন্টার ও কম্পাস" : "Tactile counter & compass",
                accent: "from-amber-500/20 to-brand-deep/90 border-amber-400/30 text-amber-300",
                tilt: "lg:rotate-2"
              }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`group relative flex min-w-[210px] snap-start flex-col justify-between rounded-3xl border bg-gradient-to-br p-4 shadow-[0_14px_34px_rgba(0,0,0,0.4)] transition-all duration-300 hover:-translate-y-2 hover:rotate-0 hover:shadow-[0_22px_45px_rgba(0,0,0,0.55)] lg:min-w-0 ${card.accent} ${card.tilt}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/25">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                      {card.tag}
                    </span>
                  </div>
                  <div className="mt-5">
                    <h3 className="text-sm font-bold text-white">{card.title}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-300">{card.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      {/* Fasting Schedule (Today & Tomorrow) + Daily Reflection */}
      <ScrollReveal delayMs={90}>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {/* Today's Sehri & Iftar */}
          <div className="relative overflow-hidden rounded-3xl border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/60 via-brand-deep/85 to-brand-deep/95 p-3.5 shadow-xl backdrop-blur sm:p-5">
            <div className="flex items-center justify-between gap-1">
              <span className="rounded-full border border-brand-gold/40 bg-brand-gold/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-brand-gold shadow-[0_0_16px_rgba(252,211,77,0.18)] sm:px-4 sm:py-1.5 sm:text-sm sm:tracking-[0.18em]">
                {lang === "bn" ? "আজ" : "Today"}
              </span>
              <span className="hidden text-[11px] text-slate-400 sm:inline">{t("prayer.sehriLastTime")}</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-3">
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-brand-deep/65 px-2.5 py-2 sm:block sm:p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-sand/80 sm:gap-1.5 sm:tracking-[0.18em]">
                  <FiSunrise className="h-3.5 w-3.5 text-brand-gold" />
                  <span>{lang === "bn" ? "সেহরি" : "Sehri"}</span>
                </div>
                <p className="whitespace-nowrap font-display text-sm font-bold text-white sm:mt-1.5 sm:text-lg xl:text-xl">
                  {formatTo12Hour(shiftTime(adjustedTodayTimes.Fajr, -imsakOffset), lang)}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-brand-deep/65 px-2.5 py-2 sm:block sm:p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-sand/80 sm:gap-1.5 sm:tracking-[0.18em]">
                  <FiSunset className="h-3.5 w-3.5 text-brand-teal" />
                  <span>{lang === "bn" ? "ইফতার" : "Iftar"}</span>
                </div>
                <p className="whitespace-nowrap font-display text-sm font-bold text-white sm:mt-1.5 sm:text-lg xl:text-xl">
                  {formatTo12Hour(adjustedTodayTimes.Maghrib, lang)}
                </p>
              </div>
            </div>
          </div>

          {/* Tomorrow's Sehri & Iftar */}
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-brand-deep/70 p-3.5 shadow-xl backdrop-blur sm:p-5">
            <div className="flex items-center justify-between gap-1">
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-300 sm:px-3.5 sm:py-1.5 sm:text-xs sm:tracking-[0.18em]">
                {lang === "bn" ? "আগামীকাল" : "Tomorrow"}
              </span>
              <span className="hidden text-[11px] text-slate-500 sm:inline">{t("prayer.maghribTime")}</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-3">
              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-brand-deep/55 px-2.5 py-2 sm:block sm:p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:gap-1.5 sm:tracking-[0.18em]">
                  <FiSunrise className="h-3.5 w-3.5 text-brand-sand/80" />
                  <span>{lang === "bn" ? "সেহরি" : "Sehri"}</span>
                </div>
                <p className="whitespace-nowrap font-display text-sm font-bold text-slate-100 sm:mt-1.5 sm:text-lg xl:text-xl">
                  {formatTo12Hour(shiftTime(adjustedTomorrowTimes.Fajr, -imsakOffset), lang)}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-brand-deep/55 px-2.5 py-2 sm:block sm:p-3">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 sm:gap-1.5 sm:tracking-[0.18em]">
                  <FiSunset className="h-3.5 w-3.5 text-brand-teal/80" />
                  <span>{lang === "bn" ? "ইফতার" : "Iftar"}</span>
                </div>
                <p className="whitespace-nowrap font-display text-sm font-bold text-slate-100 sm:mt-1.5 sm:text-lg xl:text-xl">
                  {formatTo12Hour(adjustedTomorrowTimes.Maghrib, lang)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Reflection / Quote */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-brand-gold/20 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/85 to-brand-deep/95 p-6 shadow-xl backdrop-blur">
          <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-brand-gold/10 blur-2xl" />
          <div className="relative z-10 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-brand-gold/85">
              {lang === "bn" ? "আজকের বাণী" : "Daily Reflection"}
            </p>
            <span className="font-arabic text-sm text-brand-sand/70">الْحَمْدُ لِلَّهِ</span>
          </div>

          <p className="relative z-10 my-3 font-display text-lg leading-relaxed text-slate-100 italic">
            {lang === "bn"
              ? "\"নিশ্চয়ই আল্লাহর স্মরণে অন্তর প্রশান্ত হয়।\""
              : "\"Verily, in the remembrance of Allah do hearts find rest.\""}
          </p>

          <p className="relative z-10 text-xs font-medium text-brand-sand/75">
            {lang === "bn" ? "— সূরা আর-রাদ ১৩:২৮" : "— Surah Ar-Ra'd 13:28"}
          </p>
        </div>
      </div>
      </ScrollReveal>

      {/* Iftar Near Me – Share. Find. Help. */}
      <ScrollReveal delayMs={110}>
      <section className="relative overflow-hidden rounded-[2rem] border border-emerald-400/40 bg-gradient-to-br from-emerald-950/90 via-brand-deep/95 to-brand-emerald/75 p-4 shadow-[0_20px_56px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 left-1/4 h-40 w-40 rounded-full bg-brand-gold/15 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-4 sm:gap-6">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-4">
              <div className="flex items-center gap-3 sm:block">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.25)] sm:h-14 sm:w-14">
                  <FiGift className="h-5 w-5 sm:h-7 sm:w-7" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                    {lang === "bn" ? "রমজান কমিউনিটি" : "Ramadan Community"}
                  </span>
                  <span className="rounded-full border border-brand-gold/35 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.15em] text-brand-gold">
                    Share. Find. Help.
                  </span>
                </div>
              </div>
              <div>
                <div className="hidden flex-wrap items-center gap-2 sm:flex">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-200">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                    {lang === "bn" ? "রমজান কমিউনিটি" : "Ramadan Community"}
                  </span>
                  <span className="rounded-full border border-brand-gold/35 bg-brand-gold/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">
                    Share. Find. Help.
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold leading-snug text-white sm:mt-2 sm:text-3xl">
                  {lang === "bn"
                    ? "Iftar Hub – খুঁজুন, শেয়ার করুন, সাহায্য করুন"
                    : "Iftar Hub – Share. Find. Help."}
                </h2>
                <p className="mt-1 line-clamp-2 max-w-2xl text-xs leading-relaxed text-slate-300 sm:line-clamp-none sm:text-sm">
                  {lang === "bn"
                    ? "আজ ও আগামীকাল কোথায় ফ্রি ইফতার হচ্ছে লাইভ স্ট্যাটাসসহ দেখুন, আপনার এলাকার আয়োজন যোগ করুন এবং স্বেচ্ছাসেবক হিসেবে পাশে দাঁড়ান।"
                    : "Discover live free Iftar spots near you with real-time availability, share local initiatives, and support organizers."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5 md:shrink-0">
              <Link
                href="/iftar"
                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-brand-teal bg-brand-teal px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-deep shadow-[0_0_24px_rgba(102,195,177,0.35)] transition hover:scale-[1.02] hover:opacity-90 sm:w-auto sm:gap-2 sm:px-5 sm:py-3 sm:text-xs"
              >
                <FiMapPin className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>{lang === "bn" ? "ইফতার হাব" : "Explore Hub"}</span>
              </Link>
              <Link
                href="/iftar?submit=1"
                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-brand-gold/45 bg-brand-gold/15 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-brand-gold transition hover:bg-brand-gold hover:text-brand-deep sm:w-auto sm:px-5 sm:py-3 sm:text-xs"
              >
                <FiPlus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>{lang === "bn" ? "যোগ করুন" : "Add Spot"}</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/85 sm:hidden">
            <span>{lang === "bn" ? "দ্রুত অ্যাকশন" : "Quick Actions"}</span>
            <span>{lang === "bn" ? "স্লাইড করুন →" : "Swipe →"}</span>
          </div>

          <div className="flex w-full min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:pb-0">
            <Link
              href="/iftar"
              className="group w-[168px] shrink-0 snap-start rounded-2xl border border-white/10 bg-brand-deep/65 p-3 transition hover:border-emerald-400/45 hover:bg-brand-deep/85 sm:w-auto sm:p-4"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 sm:h-8 sm:w-8">
                  <FiNavigation className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-300 sm:text-[10px]">
                  {lang === "bn" ? "লাইভ ম্যাপ" : "Live Map"}
                </span>
              </div>
              <h3 className="mt-2.5 text-xs font-bold text-white group-hover:text-emerald-200 sm:mt-3 sm:text-sm">
                {lang === "bn" ? "Find • আজকের ইফতার" : "Find • Free Iftar"}
              </h3>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400 sm:line-clamp-none sm:text-xs">
                {lang === "bn"
                  ? "Available স্ট্যাটাসসহ কাছের ম্যাপ ও মেনু দেখুন।"
                  : "Live status, menu, and Google Maps directions."}
              </p>
            </Link>

            <Link
              href="/iftar?submit=1"
              className="group w-[168px] shrink-0 snap-start rounded-2xl border border-white/10 bg-brand-deep/65 p-3 transition hover:border-brand-gold/45 hover:bg-brand-deep/85 sm:w-auto sm:p-4"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold sm:h-8 sm:w-8">
                  <FiPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-brand-gold sm:text-[10px]">
                  {lang === "bn" ? "সবার জন্য" : "Open to All"}
                </span>
              </div>
              <h3 className="mt-2.5 text-xs font-bold text-white group-hover:text-brand-gold sm:mt-3 sm:text-sm">
                {lang === "bn" ? "Share • আয়োজন দিন" : "Share • Post Iftar"}
              </h3>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400 sm:line-clamp-none sm:text-xs">
                {lang === "bn"
                  ? "মসজিদ বা সংগঠনের ফ্রি ইফতার পোস্ট করুন।"
                  : "Post mosques, madrasas, or local initiatives."}
              </p>
            </Link>

            <Link
              href="/iftar#thank-you-wall"
              className="group w-[168px] shrink-0 snap-start rounded-2xl border border-white/10 bg-brand-deep/65 p-3 transition hover:border-brand-teal/45 hover:bg-brand-deep/85 sm:w-auto sm:p-4"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-brand-teal/15 text-brand-teal sm:h-8 sm:w-8">
                  <FiHeart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-brand-teal sm:text-[10px]">
                  {lang === "bn" ? "কমিউনিটি" : "Community"}
                </span>
              </div>
              <h3 className="mt-2.5 text-xs font-bold text-white group-hover:text-brand-teal sm:mt-3 sm:text-sm">
                {lang === "bn" ? "Help • দোয়া ও যাচাই" : "Help • Verify & Dua"}
              </h3>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400 sm:line-clamp-none sm:text-xs">
                {lang === "bn"
                  ? "তথ্য যাচাই করুন ও আয়োজকদের জন্য দোয়া লিখুন।"
                  : "Verify spots & leave Dua on Thank You Wall."}
              </p>
            </Link>
          </div>
        </div>
      </section>
      </ScrollReveal>

      <section className="relative overflow-hidden rounded-3xl border border-brand-gold/30 bg-brand-deep/70 p-6 shadow-xl">
        {/* Decorative Frame */}
        <div className="ornament-frame absolute -left-10 -top-10 h-40 w-40 opacity-20 pointer-events-none" />
        <div className="ornament-frame absolute -right-10 -bottom-10 h-40 w-40 opacity-20 pointer-events-none rotate-180" />

        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-brand-gold">
              <FiCalendar className="h-3 w-3" />
              <span>{t("ramadan.title")}</span>
            </span>
            <p className="mt-2 font-display text-lg font-bold text-white sm:text-xl">
              {t("ramadan.note")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {t(ramadanStatusKey)}
            </span>
            <span className="rounded-full border border-brand-teal/25 bg-brand-teal/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-brand-teal">
              {t(locationModeKey)}
            </span>
          </div>
        </div>
        <div className="mt-8">
          {/* Unified Timeline Layout (Responsive) */}
          <div className="flex flex-col gap-10">
            {(() => {
              const phases = [
                { key: "rahmah", start: 1, label: t("ramadan.phase.rahmah") },
                { key: "maghfirah", start: 11, label: t("ramadan.phase.maghfirah") },
                { key: "najat", start: 21, label: t("ramadan.phase.najat") }
              ];

              return phases.map((phase) => {
                const phaseDays = ramadanDays.filter(
                  (d) => d.hijriDay >= phase.start && d.hijriDay < phase.start + 10
                );

                if (phaseDays.length === 0) return null;

                return (
                  <div key={phase.key} className="flex flex-col gap-6">
                    {/* Phase Decorative Header */}
                    <div className="flex items-center gap-6">
                      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-brand-gold/30 to-transparent" />
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] uppercase tracking-[0.4em] text-brand-gold/60 font-medium mb-1">Ramadan Phase</span>
                        <h3 className="whitespace-nowrap text-center text-sm font-bold uppercase tracking-[0.2em] text-brand-sand">
                          {phase.label}
                        </h3>
                      </div>
                      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-brand-gold/30 to-transparent" />
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:gap-5">
                      {phaseDays.map((day) => {
                        const today = isToday(day.gregorianDate);
                        return (
                          <div
                            key={day.gregorianDate}
                            className={`group relative flex flex-col lg:flex-row lg:items-center justify-between overflow-hidden rounded-2xl border p-6 md:p-8 transition-all duration-500 ${today
                              ? "border-brand-gold bg-brand-gold/15 shadow-[0_0_40px_rgba(196,160,82,0.2)] ring-2 ring-brand-gold/50 z-10 scale-[1.02]"
                              : "border-brand-gold/10 bg-brand-deep/40 hover:border-brand-gold/30 hover:bg-brand-deep/60"
                              }`}
                          >
                            {/* Today Glow Effect Decor */}
                            {today && (
                              <div className="absolute inset-0 bg-gradient-to-r from-brand-gold/10 via-transparent to-brand-gold/10 pointer-events-none animate-pulse-slow" />
                            )}
                            {/* Day and Date Section (Timeline Node) */}
                            <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10 lg:min-w-[280px]">
                              <div className="relative flex items-center justify-center min-w-[80px] sm:min-w-[100px]">
                                {/* Timeline Line Accent - Hidden on mobile */}
                                <div className="hidden sm:block absolute left-0 top-1/2 -translate-y-1/2 w-1 h-12 bg-gradient-to-b from-brand-gold/0 via-brand-gold/60 to-brand-gold/0 rounded-full" />

                                <div className="flex flex-col items-center sm:ml-4">
                                  <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.3em] text-brand-sand/50 font-bold mb-1">{t("ramadan.col.day")}</span>
                                  <span className="font-display text-5xl sm:text-6xl leading-none text-brand-sand drop-shadow-[0_0_10px_rgba(196,160,82,0.3)]">
                                    {lang === "bn" ? toBanglaDigits(day.hijriDay) : day.hijriDay}
                                  </span>
                                </div>
                              </div>

                              {/* Divider on mobile */}
                              <div className="h-px w-16 bg-brand-gold/20 sm:hidden" />

                              <div className="flex flex-col gap-1 sm:border-l border-brand-gold/10 sm:pl-6 sm:h-12 justify-center items-center sm:items-start text-center sm:text-left">
                                <span className="text-xl sm:text-2xl font-bold text-slate-100 leading-none">
                                  {lang === "bn" ? toBanglaDigits(day.gregorianDate) : day.gregorianDate}
                                </span>
                                <span className="text-xs uppercase tracking-[0.2em] text-slate-400 font-medium">
                                  {translateWeekday(day.weekday, lang)}
                                </span>
                              </div>
                            </div>

                            {/* Prayer Times Section */}
                            <div className="mt-8 lg:mt-0 w-full border-t border-brand-gold/10 pt-6 lg:w-auto lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
                              <div className="flex flex-row items-center justify-between sm:justify-around lg:justify-end gap-4 sm:gap-8 lg:gap-12 px-2 sm:px-6 lg:px-8">
                                <div className="flex flex-col items-center lg:items-end gap-1">
                                  <div className="flex items-center gap-2 text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-brand-sand/70 font-bold mb-1">
                                    <FiSunrise className="text-brand-gold text-xs" />
                                    {t("ramadan.col.sehri")}
                                  </div>
                                  <span className="text-xl sm:text-2xl font-black text-white leading-none">
                                    {formatTo12Hour(shiftTime(day.fajr, prayerAdjust - imsakOffset), lang)}
                                  </span>
                                </div>

                                <div className="h-10 w-px bg-brand-gold/10" />

                                <div className="flex flex-col items-center lg:items-start gap-1">
                                  <div className="flex items-center gap-2 text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-brand-sand/70 font-bold mb-1">
                                    <FiMoon className="text-brand-gold text-xs" />
                                    {t("ramadan.col.iftar")}
                                  </div>
                                  <span className="text-xl sm:text-2xl font-black text-white leading-none">
                                    {formatTo12Hour(shiftTime(day.maghrib, prayerAdjust), lang)}
                                  </span>
                                </div>
                              </div>
                              <div className="mt-3 flex items-center justify-center gap-2 rounded-full border border-brand-gold/20 bg-brand-gold/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-brand-sand/85">
                                <span className="flex items-center gap-2 text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-brand-sand/70 font-bold">
                                  <FiSunrise className="text-brand-gold text-xs" />
                                  {t("prayer.fajrStart")}
                                </span>
                                <span className="font-semibold normal-case tracking-normal text-white">
                                  {formatTo12Hour(shiftTime(day.fajr, prayerAdjust), lang)}
                                </span>
                              </div>
                            </div>

                            {/* Background Ornament for 'Today' */}
                            {today && (
                              <div className="absolute right-0 top-0 bottom-0 w-24 overflow-hidden pointer-events-none opacity-20 hidden lg:block">
                                <div className="ornament-frame absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-48 w-48 rotate-45" />
                              </div>
                            )}

                            {today && (
                              <div className="absolute right-0 top-0 overflow-hidden w-24 h-24 pointer-events-none">
                                <div className="absolute top-0 right-0 bg-brand-gold w-[120%] text-center py-1 text-[9px] font-black uppercase text-brand-deep rotate-45 origin-bottom-left translate-x-[18px] translate-y-[-28px] shadow-lg ring-1 ring-brand-deep/10">
                                  {t("ramadan.today")}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </section>

      <PermissionModal
        isOpen={showPermissionModal}
        onRequestClose={() => setShowPermissionModal(false)}
        onConfirm={handlePermissionConfirm}
        type={permissionType}
        title={t(
          permissionType === "location" ? "permission.loc.title" :
            permissionType === "notification" ? "permission.notif.title" :
              permissionType === "location_denied" ? "permission.loc.denied.title" :
                "permission.notif.denied.title"
        )}
        message={t(
          permissionType === "location" ? "permission.loc.message" :
            permissionType === "notification" ? "permission.notif.message" :
              permissionType === "location_denied" ? "permission.loc.denied.message" :
                "permission.notif.denied.message"
        )}
        confirmText={t(
          (permissionType === "location_denied" || permissionType === "notification_denied")
            ? "permission.close"
            : "permission.allow"
        )}
        cancelText={t(
          (permissionType === "location_denied" || permissionType === "notification_denied")
            ? "permission.later" // Or hidden?
            : "permission.later"
        )}
      />
    </section >
  );
}
