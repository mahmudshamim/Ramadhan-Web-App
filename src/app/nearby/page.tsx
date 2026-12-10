"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  FiAlertTriangle,
  FiCalendar,
  FiCamera,
  FiCheckCircle,
  FiClock,
  FiCompass,
  FiCrosshair,
  FiExternalLink,
  FiFlag,
  FiGift,
  FiHeart,
  FiImage,
  FiMapPin,
  FiNavigation,
  FiPhone,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiShare2,
  FiUsers,
  FiX
} from "react-icons/fi";
import { useLang } from "../../lib/i18n";
import { loadSettings, type AppSettings } from "../../lib/settings";
import { CITY_OPTIONS } from "../../lib/cities";
import { toBanglaDigits } from "../../lib/i18n-utils";
import IftarPosterModal, { type PosterPlace } from "../../components/IftarPosterModal";

const Map = dynamic(() => import("../../components/Map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] w-full animate-pulse items-center justify-center rounded-3xl border border-brand-gold/20 bg-brand-deep/60">
      <p className="text-sm text-slate-400">Loading Map...</p>
    </div>
  )
});

const LocationPickerMap = dynamic(() => import("../../components/LocationPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-44 w-full animate-pulse items-center justify-center rounded-2xl border border-brand-gold/20 bg-brand-deep/60">
      <p className="text-xs text-slate-400">Loading Pin Map...</p>
    </div>
  )
});

type CommunityCategory = "mosque" | "taraweeh" | "free_iftar" | "free_sehri" | "charity_event";
type PlaceType = CommunityCategory | "halal";

type PlaceReview = {
  id: string;
  flag_type: "green" | "red";
  comment: string;
  created_at: string;
};

type Place = {
  id: string | number;
  lat: number;
  lon: number;
  name: string;
  type: PlaceType;
  distance?: number;
  verified?: boolean;
  address?: string;
  taraweehTime?: string;
  iftarNote?: string;
  eventDate?: string;
  distributionTime?: string;
  googleMapsUrl?: string;
  contactPhone?: string;
  photoUrl?: string;
  availabilityStatus?: "available" | "limited" | "almost_finished" | "completed";
  iftarMenu?: string;
  availableFor?: "everyone" | "students" | "travelers";
  volunteerNeeded?: boolean;
  confirmations?: number;
  reports?: number;
  reviews?: PlaceReview[];
};

type CommunityRow = {
  id: string;
  name: string;
  category: CommunityCategory;
  lat: number;
  lon: number;
  address?: string | null;
  taraweeh_time?: string | null;
  iftar_note?: string | null;
  event_date?: string | null;
  distribution_time?: string | null;
  google_maps_url?: string | null;
  contact_phone?: string | null;
  photo_url?: string | null;
  availability_status?: "available" | "limited" | "almost_finished" | "completed" | null;
  iftar_menu?: string | null;
  available_for?: "everyone" | "students" | "travelers" | null;
  volunteer_needed?: boolean | null;
  confirmations?: number;
  reports?: number;
  reviews?: PlaceReview[];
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

type ThankYouNote = {
  id: string;
  place_id?: string | null;
  comment: string;
  created_at: string;
};

function getLocalDateOffsetStr(offsetDays: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function extractLatLonFromGoogleMapsUrl(url: string): [number, number] | null {
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lon = Number(atMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  }
  const qMatch = url.match(/[?&](?:q|ll|destination)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    const lat = Number(qMatch[1]);
    const lon = Number(qMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  }
  return null;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function NearbyPage() {
  const { lang } = useLang();
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [osmPlaces, setOsmPlaces] = useState<Place[]>([]);
  const [communityPlaces, setCommunityPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | PlaceType>("all");
  const [whenFilter, setWhenFilter] = useState<"all" | "today" | "tomorrow" | "day_after">("all");
  const [happeningNowOnly, setHappeningNowOnly] = useState(false);
  const [radiusKm, setRadiusKm] = useState<2 | 5 | 10>(5);
  const [searchQuery, setSearchQuery] = useState("");
  const [flaggedIds, setFlaggedIds] = useState<Record<string, "green" | "red">>({});
  const [thankYouNotes, setThankYouNotes] = useState<ThankYouNote[]>([]);
  const [thankYouInput, setThankYouInput] = useState("");
  const [thankYouPlaceId, setThankYouPlaceId] = useState("");
  const [thankYouPosting, setThankYouPosting] = useState(false);
  const [posterPlace, setPosterPlace] = useState<PosterPlace | null>(null);

  // Flag / Review Modal State
  const [flagModal, setFlagModal] = useState<{
    placeId: string;
    placeName: string;
    flagType: "green" | "red";
  } | null>(null);
  const [flagComment, setFlagComment] = useState("");
  const [flagSubmitting, setFlagSubmitting] = useState(false);

  // Submit Modal State
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<[number, number] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "free_iftar" as CommunityCategory,
    address: "",
    taraweehTime: "",
    iftarNote: "",
    eventDate: "",
    distributionTime: "",
    googleMapsUrl: "",
    contactPhone: "",
    photoUrl: "",
    availabilityStatus: "available" as "available" | "almost_finished" | "completed",
    iftarMenu: "",
    availableFor: "everyone" as "everyone" | "students" | "travelers",
    volunteerNeeded: false
  });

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

  useEffect(() => {
    if (userCoords && !pickedCoords) {
      setPickedCoords(userCoords);
    }
  }, [userCoords, pickedCoords]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (
      tab === "mosque" ||
      tab === "taraweeh" ||
      tab === "free_iftar" ||
      tab === "free_sehri" ||
      tab === "charity_event" ||
      tab === "halal"
    ) {
      setActiveTab(tab);
    }
    const submit = params.get("submit");
    if (
      submit === "free_iftar" ||
      submit === "free_sehri" ||
      submit === "charity_event" ||
      submit === "taraweeh" ||
      submit === "mosque"
    ) {
      setForm((prev) => ({ ...prev, category: submit }));
      setSubmitFeedback(null);
      setShowSubmitModal(true);
    }
  }, []);

  const fetchCommunityPlaces = useCallback(async (coords: [number, number]) => {
    try {
      const res = await fetch("/api/nearby/places");
      if (!res.ok) return;
      const data = (await res.json()) as { places?: CommunityRow[] };
      const [lat, lon] = coords;
      const mapped: Place[] = (data.places ?? []).map((row) => ({
        id: row.id,
        lat: row.lat,
        lon: row.lon,
        name: row.name,
        type: row.category,
        verified: true,
        address: row.address ?? undefined,
        taraweehTime: row.taraweeh_time ?? undefined,
        iftarNote: row.iftar_note ?? undefined,
        eventDate: row.event_date ?? undefined,
        distributionTime: row.distribution_time ?? undefined,
        googleMapsUrl: row.google_maps_url ?? undefined,
        contactPhone: row.contact_phone ?? undefined,
        photoUrl: row.photo_url ?? undefined,
        availabilityStatus: row.availability_status ?? "available",
        iftarMenu: row.iftar_menu ?? undefined,
        availableFor: row.available_for ?? "everyone",
        volunteerNeeded: Boolean(row.volunteer_needed),
        confirmations: row.confirmations ?? 1,
        reports: row.reports ?? 0,
        reviews: row.reviews ?? [],
        distance: calculateDistance(lat, lon, row.lat, row.lon)
      }));
      setCommunityPlaces(mapped);
    } catch {
      // Ignore community fetch errors gracefully
    }
  }, []);

  const fetchNearbyOsm = useCallback(
    async (coords: [number, number], radius: number) => {
      setLoading(true);
      setError(null);

      const [lat, lon] = coords;
      const radiusMeters = radius * 1000;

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
      setLoading(false);
    },
    [lang]
  );

  useEffect(() => {
    if (!userCoords) return;
    void fetchCommunityPlaces(userCoords);
    void fetchNearbyOsm(userCoords, radiusKm);
  }, [userCoords, radiusKm, fetchCommunityPlaces, fetchNearbyOsm]);

  const allPlaces = useMemo(() => {
    const withinRadiusCommunity = communityPlaces.filter(
      (p) => (p.distance ?? 0) <= radiusKm * 2.5
    );
    return [...withinRadiusCommunity, ...osmPlaces].sort((a, b) => {
      if (a.verified && !b.verified) return -1;
      if (!a.verified && b.verified) return 1;
      return (a.distance ?? 0) - (b.distance ?? 0);
    });
  }, [communityPlaces, osmPlaces, radiusKm]);

  const counts = useMemo(() => {
    return {
      all: allPlaces.length,
      mosque: allPlaces.filter((p) => p.type === "mosque").length,
      taraweeh: allPlaces.filter((p) => p.type === "taraweeh").length,
      free_iftar: allPlaces.filter((p) => p.type === "free_iftar").length,
      free_sehri: allPlaces.filter((p) => p.type === "free_sehri").length,
      charity_event: allPlaces.filter((p) => p.type === "charity_event").length,
      halal: allPlaces.filter((p) => p.type === "halal").length
    };
  }, [allPlaces]);

  const todayIso = useMemo(() => getLocalDateOffsetStr(0), []);
  const tomorrowIso = useMemo(() => getLocalDateOffsetStr(1), []);
  const dayAfterIso = useMemo(() => getLocalDateOffsetStr(2), []);

  const happeningNowPlaces = useMemo(() => {
    return allPlaces.filter((p) => {
      if (p.type !== "free_iftar" && p.type !== "free_sehri") return false;
      if (p.eventDate && p.eventDate !== todayIso) return false;
      return (p.availabilityStatus ?? "available") !== "completed";
    });
  }, [allPlaces, todayIso]);

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPlaces.filter((p) => {
      if (happeningNowOnly) {
        if (p.type !== "free_iftar" && p.type !== "free_sehri") return false;
        if (p.eventDate && p.eventDate !== todayIso) return false;
        if ((p.availabilityStatus ?? "available") === "completed") return false;
      }
      if (activeTab !== "all" && p.type !== activeTab) return false;
      if (whenFilter === "today") {
        // Show listings explicitly for today OR daily recurring listings (no eventDate)
        if (p.eventDate && p.eventDate !== todayIso) return false;
      } else if (whenFilter === "tomorrow") {
        if (p.eventDate && p.eventDate !== tomorrowIso) return false;
      } else if (whenFilter === "day_after") {
        if (p.eventDate && p.eventDate !== dayAfterIso) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.address ?? "").toLowerCase().includes(q) ||
        (p.iftarNote ?? "").toLowerCase().includes(q) ||
        (p.iftarMenu ?? "").toLowerCase().includes(q)
      );
    });
  }, [allPlaces, activeTab, whenFilter, happeningNowOnly, todayIso, tomorrowIso, dayAfterIso, searchQuery]);

  const handleSubmitFlag = async (e: FormEvent) => {
    e.preventDefault();
    if (!flagModal || flagSubmitting) return;
    const { placeId, flagType } = flagModal;
    setFlagSubmitting(true);

    try {
      const res = await fetch("/api/nearby/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: placeId,
          flagType,
          comment: flagComment.trim() || undefined
        })
      });
      const data = (await res.json()) as {
        ok?: boolean;
        confirmations?: number;
        reports?: number;
      };

      if (res.ok && data.ok) {
        setFlaggedIds((prev) => ({ ...prev, [placeId]: flagType }));
        setCommunityPlaces((prev) =>
          prev.map((p) => {
            if (String(p.id) !== placeId) return p;
            const nextReviews = flagComment.trim()
              ? [
                  {
                    id: `local-${Date.now()}`,
                    flag_type: flagType,
                    comment: flagComment.trim(),
                    created_at: new Date().toISOString()
                  },
                  ...(p.reviews ?? [])
                ].slice(0, 3)
              : p.reviews;
            return {
              ...p,
              confirmations:
                typeof data.confirmations === "number"
                  ? data.confirmations
                  : flagType === "green"
                    ? (p.confirmations ?? 1) + 1
                    : p.confirmations,
              reports:
                typeof data.reports === "number"
                  ? data.reports
                  : flagType === "red"
                    ? (p.reports ?? 0) + 1
                    : p.reports,
              reviews: nextReviews
            };
          })
        );
        setFlagModal(null);
        setFlagComment("");
      }
    } finally {
      setFlagSubmitting(false);
    }
  };

  useEffect(() => {
    fetch("/api/nearby/thanks")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { notes?: ThankYouNote[] } | null) => {
        if (data?.notes) setThankYouNotes(data.notes);
      })
      .catch(() => {});
  }, []);

  const handleUpdateStatus = async (
    placeId: string,
    availabilityStatus: "available" | "limited" | "completed"
  ) => {
    setCommunityPlaces((prev) =>
      prev.map((p) => (String(p.id) === placeId ? { ...p, availabilityStatus } : p))
    );
    await fetch("/api/nearby/status", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: placeId, availabilityStatus })
    }).catch(() => {});
  };

  const handleCardPhotoUpdate = async (placeId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setCommunityPlaces((prev) =>
        prev.map((p) => (String(p.id) === placeId ? { ...p, photoUrl: dataUrl } : p))
      );
      await fetch("/api/nearby/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: placeId, photoUrl: dataUrl })
      }).catch(() => {});
    } catch {
      // Ignore invalid photo
    }
  };

  const handlePostThankYou = async (e: FormEvent) => {
    e.preventDefault();
    const comment = thankYouInput.trim();
    if (!comment || thankYouPosting) return;
    setThankYouPosting(true);
    try {
      const res = await fetch("/api/nearby/thanks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeId: thankYouPlaceId || undefined,
          comment
        })
      });
      const data = (await res.json()) as { ok?: boolean; note?: ThankYouNote };
      if (res.ok && data.ok && data.note) {
        setThankYouNotes((prev) => [data.note!, ...prev]);
        setThankYouInput("");
        setThankYouPlaceId("");
      }
    } finally {
      setThankYouPosting(false);
    }
  };

  const buildWhatsAppShareUrl = (place: Place) => {
    const mapsUrl =
      place.googleMapsUrl ||
      `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
    const lines = [
      `🌙 *${place.name}*`,
      place.address ? `📍 ${place.address}` : null,
      place.distributionTime ? `⏰ ${place.distributionTime}` : null,
      place.iftarMenu ? `🍽 ${place.iftarMenu}` : null,
      place.iftarNote ? `ℹ️ ${place.iftarNote}` : null,
      `🗺️ ${mapsUrl}`
    ].filter(Boolean);
    return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch {
      // Ignore invalid image
    }
  };

  const handleSubmitPlace = async (e: FormEvent) => {
    e.preventDefault();
    const targetCoords = pickedCoords ?? userCoords;
    if (!targetCoords) return;
    setSubmitting(true);
    setSubmitFeedback(null);

    try {
      const res = await fetch("/api/nearby/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          lat: targetCoords[0],
          lon: targetCoords[1],
          address: form.address,
          taraweehTime: form.taraweehTime,
          iftarNote: form.iftarNote,
          eventDate: form.eventDate,
          distributionTime: form.distributionTime,
          googleMapsUrl: form.googleMapsUrl,
          contactPhone: form.contactPhone,
          photoUrl: form.photoUrl,
          availabilityStatus: form.availabilityStatus,
          iftarMenu: form.iftarMenu,
          availableFor: form.availableFor,
          volunteerNeeded: form.volunteerNeeded
        })
      });

      const data = (await res.json()) as {
        ok?: boolean;
        autoApproved?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitFeedback({ ok: false, msg: data.error || "Submission failed." });
      } else {
        setSubmitFeedback({
          ok: true,
          msg: data.autoApproved
            ? lang === "bn"
              ? "সাবমিট সফল! অটো মোড চালু থাকায় এটি সরাসরি ম্যাপে যুক্ত হয়েছে।"
              : "Submitted! Auto Mode is ON, so it is now live on the map."
            : lang === "bn"
              ? "সাবমিট সফল! অ্যাডমিন অ্যাপ্রুভ করলে ম্যাপে দেখা যাবে।"
              : "Submitted! It will appear on the map once approved by an admin."
        });
        setForm({
          name: "",
          category: "free_iftar",
          address: "",
          taraweehTime: "",
          iftarNote: "",
          eventDate: "",
          distributionTime: "",
          googleMapsUrl: "",
          contactPhone: "",
          photoUrl: "",
          availabilityStatus: "available",
          iftarMenu: "",
          availableFor: "everyone",
          volunteerNeeded: false
        });
        if (data.autoApproved) {
          await fetchCommunityPlaces(targetCoords);
        }
      }
    } catch {
      setSubmitFeedback({ ok: false, msg: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  const getTypeBadge = (type: PlaceType) => {
    if (type === "mosque") {
      return {
        label: lang === "bn" ? "মসজিদ" : "Mosque",
        cls: "border-brand-teal/35 bg-brand-teal/15 text-brand-teal"
      };
    }
    if (type === "taraweeh") {
      return {
        label: lang === "bn" ? "তারাবিহ" : "Taraweeh",
        cls: "border-brand-gold/40 bg-brand-gold/15 text-brand-gold"
      };
    }
    if (type === "free_iftar") {
      return {
        label: lang === "bn" ? "ফ্রি ইফতার" : "Free Iftar",
        cls: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
      };
    }
    if (type === "free_sehri") {
      return {
        label: lang === "bn" ? "ফ্রি সেহরি" : "Free Sehri",
        cls: "border-sky-400/40 bg-sky-500/15 text-sky-300"
      };
    }
    if (type === "charity_event") {
      return {
        label: lang === "bn" ? "রমজান ইভেন্ট" : "Community Event",
        cls: "border-violet-400/40 bg-violet-500/15 text-violet-300"
      };
    }
    return {
      label: lang === "bn" ? "হালাল খাবার" : "Halal Food",
      cls: "border-amber-400/35 bg-amber-500/15 text-amber-300"
    };
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 overflow-x-hidden px-4 py-10 pb-28 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-gold/85">
            {lang === "bn"
              ? "Iftar Near Me • Share. Find. Help."
              : "Iftar Near Me • Share. Find. Help."}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {lang === "bn" ? "Iftar Near Me ও মসজিদ" : "Iftar Near Me"}
          </h1>
          <p className="mt-1 text-sm text-slate-300 sm:text-base">
            {lang === "bn"
              ? "খুঁজুন, শেয়ার করুন, সাহায্য করুন — ফ্রি ইফতার, ফ্রি সেহরি, মসজিদ ও তারাবিহ এক জায়গায়।"
              : "Share. Find. Help. — Live free Iftar, free Sehri, mosques, and Taraweeh timings near you."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({ ...prev, category: "free_iftar" }));
              setSubmitFeedback(null);
              setShowSubmitModal(true);
            }}
            className="btn-gold inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition hover:scale-105"
          >
            <FiPlus className="h-3.5 w-3.5" />
            <span>{lang === "bn" ? "ফ্রি ইফতার যোগ করুন" : "Add Free Iftar"}</span>
          </button>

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
            onClick={() => {
              if (userCoords) {
                void fetchCommunityPlaces(userCoords);
                void fetchNearbyOsm(userCoords, radiusKm);
              }
            }}
            disabled={loading}
            aria-label="Refresh nearby places"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:border-brand-gold/40 hover:text-white disabled:opacity-50"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

      {/* Free Iftar Spotlight Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-400/40 bg-gradient-to-r from-emerald-950/85 via-brand-deep/90 to-brand-emerald/75 p-4 shadow-[0_14px_40px_rgba(16,185,129,0.16)] backdrop-blur-xl sm:p-5">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.22)]">
              <FiGift className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  {lang === "bn" ? "ফ্রি ইফতার স্পটলাইট" : "Free Iftar Spotlight"}
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                  {lang === "bn"
                    ? `${toBanglaDigits(counts.free_iftar)}টি স্পট পাওয়া গেছে`
                    : `${counts.free_iftar} spots nearby`}
                </span>
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-white sm:text-xl">
                {lang === "bn"
                  ? "আপনার আশেপাশের ফ্রি ইফতার লোকেশন"
                  : "Community Free Iftar Locations"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                {lang === "bn"
                  ? "কোথায় সবার জন্য ফ্রি ইফতার দেওয়া হচ্ছে দেখুন, অথবা নতুন স্পট যোগ করে অন্যদের জানান।"
                  : "Filter free Iftar spots on the map or share a spot you know with the community."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <button
              type="button"
              onClick={() => setActiveTab((prev) => (prev === "free_iftar" ? "all" : "free_iftar"))}
              className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider transition sm:px-4 sm:text-xs ${
                activeTab === "free_iftar"
                  ? "border-brand-teal bg-brand-teal text-brand-deep shadow-[0_0_20px_rgba(102,195,177,0.35)]"
                  : "border-brand-teal/45 bg-brand-teal/15 text-brand-teal hover:bg-brand-teal/25"
              }`}
            >
              <FiGift className="h-3.5 w-3.5 shrink-0" />
              <span>
                {activeTab === "free_iftar"
                  ? lang === "bn"
                    ? "সব স্থান"
                    : "Show All"
                  : lang === "bn"
                    ? "ফ্রি ইফতার"
                    : "Filter Iftar"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setForm((prev) => ({ ...prev, category: "free_iftar" }));
                setSubmitFeedback(null);
                setShowSubmitModal(true);
              }}
              className="btn-gold inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider transition hover:scale-[1.02] sm:px-4 sm:text-xs"
            >
              <FiPlus className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === "bn" ? "ইফতার যোগ করুন" : "Add Free Iftar"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Iftar Happening Now Live Strip */}
      {happeningNowPlaces.length > 0 && (
        <section className="rounded-3xl border border-emerald-400/30 bg-brand-deep/75 p-4 shadow-xl backdrop-blur">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-200">
                {lang === "bn"
                  ? `Iftar Happening Now (${toBanglaDigits(happeningNowPlaces.length)})`
                  : `Iftar Happening Now (${happeningNowPlaces.length})`}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setHappeningNowOnly((prev) => !prev)}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                happeningNowOnly
                  ? "border-emerald-400 bg-emerald-500 text-brand-deep"
                  : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
            >
              {happeningNowOnly
                ? lang === "bn"
                  ? "সব দেখান"
                  : "Show All"
                : lang === "bn"
                  ? "শুধু লাইভ দেখুন"
                  : "Live Only"}
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-1">
            {happeningNowPlaces.slice(0, 6).map((live) => {
              const st =
                live.availabilityStatus === "almost_finished"
                  ? "limited"
                  : (live.availabilityStatus ?? "available");
              return (
                <button
                  key={`live-${live.id}`}
                  type="button"
                  onClick={() => setMapCenter([live.lat, live.lon])}
                  className="flex min-w-[210px] max-w-[240px] shrink-0 flex-col gap-1 rounded-2xl border border-emerald-400/25 bg-emerald-950/50 p-3 text-left transition hover:border-emerald-300/60 hover:bg-emerald-950/80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        st === "available"
                          ? "bg-emerald-500/25 text-emerald-200"
                          : "bg-amber-500/25 text-amber-200"
                      }`}
                    >
                      {st === "available"
                        ? lang === "bn"
                          ? "Available"
                          : "Available"
                        : lang === "bn"
                          ? "Limited"
                          : "Limited"}
                    </span>
                    <span className="text-[10px] tabular-nums text-brand-sand">
                      {live.distance !== undefined ? `${live.distance.toFixed(1)} km` : ""}
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-white">{live.name}</p>
                  {live.address && <p className="truncate text-[11px] text-slate-400">{live.address}</p>}
                  {live.iftarMenu && (
                    <p className="truncate text-[10px] text-emerald-200/90">🍽 {live.iftarMenu}</p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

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

      {/* Controls Bar */}
      <section className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-3xl border border-brand-gold/20 bg-brand-deep/60 p-4 shadow-xl backdrop-blur">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 w-full items-center gap-2 overflow-x-auto pb-1 sm:w-auto sm:flex-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                ["all", lang === "bn" ? "সব" : "All", counts.all],
                ["free_iftar", lang === "bn" ? "ফ্রি ইফতার" : "Free Iftar", counts.free_iftar],
                ["free_sehri", lang === "bn" ? "ফ্রি সেহরি" : "Free Sehri", counts.free_sehri],
                ["mosque", lang === "bn" ? "মসজিদ" : "Mosques", counts.mosque],
                ["taraweeh", lang === "bn" ? "তারাবিহ" : "Taraweeh", counts.taraweeh],
                ["charity_event", lang === "bn" ? "ইভেন্ট/সদকা" : "Events", counts.charity_event],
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === "bn"
                  ? "এলাকা, মসজিদ, ইফতার বা ইভেন্টের নাম খুঁজুন..."
                  : "Search by area, mosque, Iftar, or event..."
              }
              className="h-11 w-full rounded-xl border border-white/15 bg-brand-deep/85 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-brand-deep/80 p-1 text-[11px] sm:flex sm:items-center sm:text-xs">
            {(
              [
                ["all", lang === "bn" ? "সব দিন" : "All"],
                ["today", lang === "bn" ? "আজ" : "Today"],
                ["tomorrow", lang === "bn" ? "আগামীকাল" : "Tomorrow"],
                ["day_after", lang === "bn" ? "পরশু" : "Day After"]
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setWhenFilter(val)}
                className={`whitespace-nowrap rounded-lg px-2 py-1.5 text-center font-semibold transition sm:px-3 ${
                  whenFilter === val
                    ? "bg-brand-teal text-brand-deep shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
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

      {/* Results Grid */}
      {loading && allPlaces.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-white/5" />
          ))}
        </div>
      ) : filteredPlaces.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlaces.map((place) => {
            const badge = getTypeBadge(place.type);
            const strId = String(place.id);
            const userFlag = flaggedIds[strId];
            const isFlaggedWarning = (place.reports ?? 0) >= 3 && (place.reports ?? 0) > (place.confirmations ?? 1);

            return (
              <article
                key={`${place.type}-${place.id}`}
                className={`group flex flex-col justify-between gap-4 rounded-3xl border p-5 shadow-lg backdrop-blur transition-all hover:-translate-y-0.5 ${
                  place.type === "free_iftar"
                    ? "border-emerald-400/45 bg-gradient-to-br from-emerald-950/75 via-brand-deep/85 to-brand-emerald/45 shadow-[0_10px_30px_rgba(16,185,129,0.12)] hover:border-emerald-300/70"
                    : place.verified
                      ? "border-brand-gold/35 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/80 to-brand-deep hover:border-brand-gold/60"
                      : "border-brand-gold/15 bg-brand-deep/65 hover:border-brand-gold/40 hover:bg-brand-emerald/30"
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {place.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-brand-gold/40 bg-brand-gold/15 px-2 py-0.5 text-[10px] font-bold text-brand-gold">
                          <FiCheckCircle className="h-3 w-3" />
                          {lang === "bn" ? "ভেরিফায়েড" : "Verified"}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-brand-sand">
                      <FiNavigation className="h-3 w-3 text-brand-gold" />
                      {place.distance !== undefined
                        ? `${lang === "bn" ? toBanglaDigits(place.distance.toFixed(1)) : place.distance.toFixed(1)} km`
                        : "--"}
                    </span>
                  </div>

                  {place.photoUrl && (
                    <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-white/10">
                      <img
                        src={place.photoUrl}
                        alt={place.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <h3 className="text-base font-semibold text-white transition group-hover:text-brand-gold">
                    {place.name}
                  </h3>

                  {place.address && <p className="text-xs text-slate-400">{place.address}</p>}

                  {(place.eventDate || place.distributionTime) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {place.eventDate && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                          <FiCalendar className="h-3 w-3" />
                          {place.eventDate === todayIso
                            ? lang === "bn"
                              ? "আজ"
                              : "Today"
                            : place.eventDate === tomorrowIso
                              ? lang === "bn"
                                ? "আগামীকাল"
                                : "Tomorrow"
                              : place.eventDate}
                        </span>
                      )}
                      {place.distributionTime && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-sand">
                          <FiClock className="h-3 w-3 text-brand-gold" />
                          {place.distributionTime}
                        </span>
                      )}
                    </div>
                  )}

                  {place.iftarMenu && (
                    <div className="flex flex-wrap gap-1">
                      {place.iftarMenu
                        .split(",")
                        .map((m) => m.trim())
                        .filter(Boolean)
                        .map((item, idx) => (
                          <span
                            key={`${item}-${idx}`}
                            className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200"
                          >
                            {item}
                          </span>
                        ))}
                    </div>
                  )}

                  {(place.availableFor && place.availableFor !== "everyone") || place.volunteerNeeded ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {place.availableFor && place.availableFor !== "everyone" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                          <FiUsers className="h-3 w-3" />
                          {place.availableFor === "students"
                            ? lang === "bn"
                              ? "শিক্ষার্থীদের জন্য"
                              : "Students"
                            : lang === "bn"
                              ? "মুসাফিরদের জন্য"
                              : "Travelers"}
                        </span>
                      )}
                      {place.volunteerNeeded && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                          {lang === "bn" ? "🙋 স্বেচ্ছাসেবক প্রয়োজন" : "🙋 Volunteer Needed"}
                        </span>
                      )}
                    </div>
                  ) : null}

                  {place.verified && (place.type === "free_iftar" || place.type === "free_sehri") && (
                    <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-brand-deep/65 p-2">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="mr-1 text-[10px] font-semibold text-slate-400">
                          {lang === "bn" ? "স্ট্যাটাস:" : "Status:"}
                        </span>
                        {(
                          [
                            ["available", "Available", "bg-emerald-500 text-brand-deep"],
                            ["limited", "Limited", "bg-amber-400 text-brand-deep"],
                            ["completed", "Completed", "bg-slate-400 text-brand-deep"]
                          ] as const
                        ).map(([st, lbl, activeCls]) => {
                          const normalized =
                            place.availabilityStatus === "almost_finished"
                              ? "limited"
                              : (place.availabilityStatus ?? "available");
                          const isActive = normalized === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleUpdateStatus(strId, st)}
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                                isActive ? activeCls : "text-slate-400 hover:bg-white/5 hover:text-white"
                              }`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-300">
                        {(place.availabilityStatus ?? "available") === "available"
                          ? lang === "bn"
                            ? "এখনো ইফতার পাওয়া যাচ্ছে।"
                            : "Iftar is currently available."
                          : place.availabilityStatus === "completed"
                            ? lang === "bn"
                              ? "আজকের বিতরণ শেষ।"
                              : "Today's distribution is completed."
                            : lang === "bn"
                              ? "খাবার সীমিত, দ্রুত যোগাযোগ করুন।"
                              : "Limited stock, hurry up."}
                      </p>
                    </div>
                  )}

                  {place.taraweehTime && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-gold">
                      <FiClock className="h-3.5 w-3.5" />
                      {lang === "bn" ? "তারাবিহ:" : "Taraweeh:"} {place.taraweehTime}
                    </p>
                  )}

                  {place.iftarNote && (
                    <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-200">
                      {place.iftarNote}
                    </p>
                  )}

                  {place.contactPhone && (
                    <a
                      href={`tel:${place.contactPhone}`}
                      className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-brand-teal hover:underline"
                    >
                      <FiPhone className="h-3 w-3" />
                      <span>{place.contactPhone}</span>
                    </a>
                  )}

                  {isFlaggedWarning && (
                    <p className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-[11px] font-medium text-rose-200">
                      <FiAlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                      <span>
                        {lang === "bn"
                          ? "সতর্কতা: ভুল তথ্যের রিপোর্ট রয়েছে"
                          : "Caution: Multiple wrong-info reports"}
                      </span>
                    </p>
                  )}

                  {place.reviews && place.reviews.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      {place.reviews.slice(0, 2).map((rev) => (
                        <div
                          key={rev.id}
                          className={`flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] ${
                            rev.flag_type === "green"
                              ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
                              : "border-rose-400/20 bg-rose-500/10 text-rose-200"
                          }`}
                        >
                          <FiFlag className="mt-0.5 h-3 w-3 shrink-0" />
                          <span className="line-clamp-2">{rev.comment}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMapCenter([place.lat, place.lon])}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 transition hover:text-white"
                    >
                      <FiCompass className="h-3.5 w-3.5 text-brand-teal" />
                      <span>{lang === "bn" ? "ম্যাপ" : "Map"}</span>
                    </button>

                    {place.verified && (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(userFlag)}
                          onClick={() => {
                            setFlagComment("");
                            setFlagModal({ placeId: strId, placeName: place.name, flagType: "green" });
                          }}
                          title={lang === "bn" ? "গ্রিন ফ্ল্যাগ (ভালো / সঠিক)" : "Green Flag (Good / Verified)"}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                            userFlag === "green"
                              ? "border-emerald-400/50 bg-emerald-500/25 text-emerald-200"
                              : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                          }`}
                        >
                          <FiFlag className="h-3 w-3" />
                          <span>
                            {lang === "bn"
                              ? toBanglaDigits(place.confirmations ?? 1)
                              : place.confirmations ?? 1}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(userFlag)}
                          onClick={() => {
                            setFlagComment("");
                            setFlagModal({ placeId: strId, placeName: place.name, flagType: "red" });
                          }}
                          title={lang === "bn" ? "রেড ফ্ল্যাগ (ভুল তথ্য রিপোর্ট)" : "Red Flag (Report Wrong Info)"}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                            userFlag === "red"
                              ? "border-rose-400/50 bg-rose-500/25 text-rose-200"
                              : "border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                          }`}
                        >
                          <FiFlag className="h-3 w-3" />
                          <span>
                            {lang === "bn" ? toBanglaDigits(place.reports ?? 0) : place.reports ?? 0}
                          </span>
                        </button>

                        <label
                          title={lang === "bn" ? "বিতরণের আসল ছবি আপডেট করুন" : "Upload real photo update"}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:border-brand-gold/40 hover:text-white"
                        >
                          <FiCamera className="h-3 w-3 text-brand-gold" />
                          <span className="hidden sm:inline">{lang === "bn" ? "ছবি" : "Photo"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleCardPhotoUpdate(strId, e)}
                            className="hidden"
                          />
                        </label>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {place.verified && (
                      <button
                        type="button"
                        onClick={() => setPosterPlace(place)}
                        title={lang === "bn" ? "Auto Share Poster তৈরি করুন" : "Generate Shareable Poster"}
                        className="inline-flex items-center gap-1 rounded-full border border-brand-gold/35 bg-brand-gold/15 px-2.5 py-1 text-xs font-semibold text-brand-gold transition hover:bg-brand-gold hover:text-brand-deep"
                      >
                        <FiImage className="h-3 w-3" />
                        <span className="hidden sm:inline">{lang === "bn" ? "পোস্টার" : "Poster"}</span>
                      </button>
                    )}

                    <a
                      href={buildWhatsAppShareUrl(place)}
                      target="_blank"
                      rel="noreferrer"
                      title={lang === "bn" ? "WhatsApp-এ শেয়ার করুন" : "Share on WhatsApp"}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500 hover:text-brand-deep"
                    >
                      <FiShare2 className="h-3 w-3" />
                      <span className="hidden sm:inline">{lang === "bn" ? "শেয়ার" : "Share"}</span>
                    </a>

                    <a
                      href={
                        place.googleMapsUrl ||
                        `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/10 px-3 py-1 text-xs font-semibold text-brand-sand transition hover:bg-brand-gold hover:text-brand-deep"
                    >
                      <span>{lang === "bn" ? "দিকনির্দেশনা" : "Directions"}</span>
                      <FiExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/15 bg-brand-deep/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            {lang === "bn" ? "এই ক্যাটাগরিতে কোনো স্থান পাওয়া যায়নি" : "No places found in this category"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "bn"
              ? "আপনি চাইলে উপরে 'স্থান যুক্ত করুন' বাটন দিয়ে নতুন তথ্য সাবমিট করতে পারেন।"
              : "You can submit a verified mosque, Taraweeh, or free Iftar spot using Submit Place."}
          </p>
        </div>
      )}

      {/* Thank You Wall */}
      <section
        id="thank-you-wall"
        className="relative overflow-hidden rounded-3xl border border-brand-gold/25 bg-gradient-to-br from-brand-emerald/45 via-brand-deep/90 to-brand-deep p-6 shadow-xl backdrop-blur-xl"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/35 bg-brand-gold/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-brand-gold">
              <FiHeart className="h-3 w-3" />
              {lang === "bn" ? "Thank You Wall" : "Thank You Wall"}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              {lang === "bn" ? "আয়োজকদের জন্য ধন্যবাদ ও দোয়া" : "Community Appreciation & Dua"}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {lang === "bn"
                ? "যারা বিনামূল্যে ইফতার ও সেহরির আয়োজন করছেন, তাদের জন্য ভালোবাসা ও দোয়া লিখুন।"
                : "Send a thank you note and Dua for the mosques, groups, and volunteers serving free Iftar."}
            </p>
          </div>
        </div>

        <form onSubmit={handlePostThankYou} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(lang === "bn"
              ? [
                  "জাযাকাল্লাহু খাইরান 🤲",
                  "আল্লাহ আপনাদের দান কবুল করুন",
                  "দারুণ ও পরিচ্ছন্ন আয়োজন ❤️",
                  "রোজাদারদের পক্ষ থেকে অসংখ্য ধন্যবাদ"
                ]
              : [
                  "JazakAllahu Khayran 🤲",
                  "May Allah accept your charity",
                  "Wonderful & well-organized ❤️"
                ]
            ).map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setThankYouInput(chip)}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-brand-gold"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            {communityPlaces.length > 0 && (
              <select
                value={thankYouPlaceId}
                onChange={(e) => setThankYouPlaceId(e.target.value)}
                className="h-11 rounded-xl border border-white/15 bg-brand-deep/90 px-3 text-xs text-slate-200 focus:border-brand-gold/50 focus:outline-none sm:max-w-[210px]"
              >
                <option value="">
                  {lang === "bn" ? "সকল আয়োজক (সাধারণ)" : "All Organizers (General)"}
                </option>
                {communityPlaces.slice(0, 30).map((cp) => (
                  <option key={String(cp.id)} value={String(cp.id)}>
                    {cp.name}
                  </option>
                ))}
              </select>
            )}
            <input
              value={thankYouInput}
              onChange={(e) => setThankYouInput(e.target.value)}
              maxLength={240}
              placeholder={
                lang === "bn"
                  ? "আয়োজকদের জন্য আপনার ধন্যবাদ বা দোয়া লিখুন..."
                  : "Write a thank you message or Dua..."
              }
              className="h-11 flex-1 rounded-xl border border-white/15 bg-brand-deep/90 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={thankYouPosting || !thankYouInput.trim()}
              className="btn-gold h-11 rounded-xl px-5 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
            >
              {thankYouPosting
                ? lang === "bn"
                  ? "পাঠানো হচ্ছে..."
                  : "Posting..."
                : lang === "bn"
                  ? "দোয়া পাঠান"
                  : "Send Dua"}
            </button>
          </div>
        </form>

        {thankYouNotes.length > 0 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {thankYouNotes.slice(0, 6).map((note) => {
              const targetPlace = note.place_id
                ? communityPlaces.find((p) => String(p.id) === String(note.place_id))
                : null;
              return (
                <div
                  key={note.id}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-brand-gold/20 bg-brand-deep/65 p-3.5"
                >
                  <p className="text-xs leading-relaxed text-slate-100">{note.comment}</p>
                  <div className="flex items-center justify-between text-[10px] text-brand-sand/75">
                    <span>{targetPlace ? `📍 ${targetPlace.name}` : "🌙 Ramadan Community"}</span>
                    <span>{new Date(note.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Free Iftar Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div
            style={{ maxWidth: "520px", backgroundColor: "#071B1B" }}
            className="relative max-h-[90dvh] w-full overflow-y-auto rounded-3xl border border-brand-gold/40 bg-[#071B1B] p-5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.85)] sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-gold">
                  {lang === "bn" ? "Iftar Near Me • Share. Find. Help." : "Iftar Near Me • Share. Find. Help."}
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-white">
                  {lang === "bn" ? "🌙 ফ্রি ইফতার যোগ করুন" : "🌙 Add Free Iftar"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {lang === "bn"
                    ? "মসজিদ, মাদ্রাসা, সংগঠন বা ব্যক্তিগত ফ্রি ইফতার আয়োজনের তথ্য সবার সাথে শেয়ার করুন।"
                    : "Share a free Iftar location from a mosque, madrasa, organization, or personal initiative."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-200 transition hover:border-brand-gold/40 hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPlace} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-200">
                <span>
                  {lang === "bn"
                    ? "মসজিদ / মাদ্রাসা / আয়োজকের নাম *"
                    : "Mosque / Madrasa / Organization Name *"}
                </span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value, category: "free_iftar" })}
                  placeholder={
                    lang === "bn"
                      ? "যেমন: শরীয়তপুর কেন্দ্রীয় জামে মসজিদ"
                      : "e.g. Shariatpur Central Jame Mosque"
                  }
                  className="h-11 rounded-xl border border-white/20 bg-[#0B2B2B] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-brand-gold/60 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-200">
                <span>{lang === "bn" ? "ঠিকানা / এলাকা" : "Location / Area"}</span>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder={
                    lang === "bn"
                      ? "যেমন: পালং / জাজিরা, শরীয়তপুর"
                      : "e.g. Palong / Zajira, Shariatpur"
                  }
                  className="h-11 rounded-xl border border-white/20 bg-[#0B2B2B] px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-brand-gold/60 focus:outline-none"
                />
              </label>

              {true && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span>{lang === "bn" ? "তারিখ (ঐচ্ছিক)" : "Date (Optional)"}</span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, eventDate: "" })}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            form.eventDate === ""
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-300"
                          }`}
                        >
                          {lang === "bn" ? "প্রতিদিন" : "Daily"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, eventDate: todayIso })}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            form.eventDate === todayIso
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-300"
                          }`}
                        >
                          {lang === "bn" ? "আজ" : "Today"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, eventDate: tomorrowIso })}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            form.eventDate === tomorrowIso
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-300"
                          }`}
                        >
                          {lang === "bn" ? "আগামীকাল" : "Tomorrow"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, eventDate: dayAfterIso })}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            form.eventDate === dayAfterIso
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-300"
                          }`}
                        >
                          {lang === "bn" ? "পরশু" : "Day After"}
                        </button>
                      </div>
                      <input
                        type="date"
                        min={todayIso}
                        value={form.eventDate}
                        onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                        className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white focus:border-brand-gold/50 focus:outline-none"
                      />
                    </div>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span>{lang === "bn" ? "বিতরণের সময়" : "Distribution Time"}</span>
                      <input
                        value={form.distributionTime}
                        onChange={(e) => setForm({ ...form, distributionTime: e.target.value })}
                        placeholder={lang === "bn" ? "যেমন: ৫:৪৫ PM" : "e.g. 5:45 PM"}
                        className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5 text-xs text-slate-300">
                    <span>{lang === "bn" ? "ইফতার মেনু (ঐচ্ছিক)" : "Iftar Menu (Optional)"}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(lang === "bn"
                        ? ["খেজুর", "পানি", "ছোলা", "পেঁয়াজু", "বিরিয়ানি", "খিচুড়ি"]
                        : ["Dates", "Water", "Chana", "Piyaju", "Biryani", "Khichuri"]
                      ).map((item) => {
                        const currentItems = form.iftarMenu
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        const selected = currentItems.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => {
                              const next = selected
                                ? currentItems.filter((i) => i !== item)
                                : [...currentItems, item];
                              setForm({ ...form, iftarMenu: next.join(", ") });
                            }}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                              selected
                                ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                                : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                            }`}
                          >
                            {selected ? `✓ ${item}` : `+ ${item}`}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      value={form.iftarMenu}
                      onChange={(e) => setForm({ ...form, iftarMenu: e.target.value })}
                      placeholder={
                        lang === "bn" ? "যেমন: খেজুর, ছোলা, বিরিয়ানি, পানি" : "e.g. Dates, Chana, Biryani, Water"
                      }
                      className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span>{lang === "bn" ? "কাদের জন্য উন্মুক্ত" : "Available For"}</span>
                      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-brand-deep/80 p-1">
                        {(
                          [
                            ["everyone", lang === "bn" ? "সবার জন্য" : "Everyone"],
                            ["students", lang === "bn" ? "শিক্ষার্থী" : "Students"],
                            ["travelers", lang === "bn" ? "মুসাফির" : "Travelers"]
                          ] as const
                        ).map(([val, lbl]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setForm({ ...form, availableFor: val })}
                            className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                              form.availableFor === val
                                ? "bg-brand-gold text-brand-deep"
                                : "text-slate-300 hover:text-white"
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col justify-end">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, volunteerNeeded: !form.volunteerNeeded })}
                        className={`flex h-10 items-center justify-between rounded-xl border px-3 text-xs font-semibold transition ${
                          form.volunteerNeeded
                            ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                            : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                        }`}
                      >
                        <span>{lang === "bn" ? "স্বেচ্ছাসেবক প্রয়োজন?" : "Volunteer Needed?"}</span>
                        <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">
                          {form.volunteerNeeded ? (lang === "bn" ? "হ্যাঁ" : "YES") : lang === "bn" ? "না" : "NO"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                    <span>{lang === "bn" ? "আয়োজনের বিবরণ" : "Distribution Details"}</span>
                    <input
                      value={form.iftarNote}
                      onChange={(e) => setForm({ ...form, iftarNote: e.target.value })}
                      placeholder={
                        lang === "bn"
                          ? "যেমন: সবার জন্য ফ্রি ইফতার ও পানি"
                          : "e.g. Free Iftar & water served for all"
                      }
                      className="h-11 rounded-xl border border-white/15 bg-white/5 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                    />
                  </label>
                </>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  <span>{lang === "bn" ? "যোগাযোগ নম্বর (ঐচ্ছিক)" : "Contact Number (Optional)"}</span>
                  <input
                    type="tel"
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  <span>{lang === "bn" ? "Google Maps লিংক (ঐচ্ছিক)" : "Google Maps Link (Optional)"}</span>
                  <input
                    type="url"
                    value={form.googleMapsUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, googleMapsUrl: val });
                      const extracted = extractLatLonFromGoogleMapsUrl(val);
                      if (extracted) setPickedCoords(extracted);
                    }}
                    placeholder="https://maps.google.com/..."
                    className="h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>{lang === "bn" ? "ছবি যোগ করুন (ঐচ্ছিক)" : "Photo (Optional)"}</span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-brand-gold/40 hover:text-white">
                    <FiCamera className="h-3.5 w-3.5 text-brand-gold" />
                    <span>{lang === "bn" ? "ছবি বাছাই করুন" : "Choose Photo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {form.photoUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={form.photoUrl}
                        alt="Preview"
                        className="h-10 w-10 rounded-lg border border-white/15 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, photoUrl: "" })}
                        className="text-[11px] text-rose-300 hover:underline"
                      >
                        {lang === "bn" ? "মুছুন" : "Remove"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Map Pin Picker */}
              {(pickedCoords || userCoords) && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-200">
                      {lang === "bn"
                        ? "ম্যাপে ট্যাপ বা পিন ড্র্যাগ করে সঠিক স্থান দিন"
                        : "Tap map or drag pin to set exact spot"}
                    </span>
                    {userCoords && (
                      <button
                        type="button"
                        onClick={() => setPickedCoords(userCoords)}
                        className="inline-flex items-center gap-1 rounded-full border border-brand-teal/35 bg-brand-teal/15 px-2.5 py-0.5 text-[10px] font-semibold text-brand-teal transition hover:bg-brand-teal/25"
                      >
                        <FiCrosshair className="h-3 w-3" />
                        <span>{lang === "bn" ? "আমার GPS" : "My GPS"}</span>
                      </button>
                    )}
                  </div>
                  <LocationPickerMap
                    coords={(pickedCoords ?? userCoords)!}
                    onChange={(next) => setPickedCoords(next)}
                  />
                  <p className="text-[11px] tabular-nums text-slate-400">
                    {lang === "bn" ? "নির্বাচিত কো-অর্ডিনেট:" : "Selected coordinates:"}{" "}
                    <span className="text-brand-sand">
                      {(pickedCoords ?? userCoords)![0].toFixed(5)}, {(pickedCoords ?? userCoords)![1].toFixed(5)}
                    </span>
                  </p>
                </div>
              )}

              {submitFeedback && (
                <p
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    submitFeedback.ok
                      ? "border-brand-teal/40 bg-brand-teal/15 text-brand-teal"
                      : "border-red-500/40 bg-red-500/15 text-red-300"
                  }`}
                >
                  {submitFeedback.msg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !(pickedCoords ?? userCoords)}
                className="btn-gold mt-1 w-full rounded-xl py-3.5 text-xs font-bold uppercase tracking-[0.2em] disabled:opacity-50"
              >
                {submitting
                  ? lang === "bn"
                    ? "সাবমিট হচ্ছে..."
                    : "Submitting..."
                  : lang === "bn"
                    ? "সাবমিট করুন"
                    : "Submit Place"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Green Flag / Red Flag Review Modal */}
      {flagModal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div
            style={{ maxWidth: "420px" }}
            className={`relative w-full rounded-3xl border bg-gradient-to-br p-5 shadow-[0_24px_64px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:p-6 ${
              flagModal.flagType === "green"
                ? "border-emerald-400/40 from-emerald-950/90 via-brand-deep/95 to-brand-deep"
                : "border-rose-400/40 from-rose-950/85 via-brand-deep/95 to-brand-deep"
            }`}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] ${
                    flagModal.flagType === "green"
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                      : "border-rose-400/40 bg-rose-500/15 text-rose-300"
                  }`}
                >
                  <FiFlag className="h-3 w-3" />
                  {flagModal.flagType === "green"
                    ? lang === "bn"
                      ? "গ্রিন ফ্ল্যাগ রিভিউ"
                      : "Green Flag Review"
                    : lang === "bn"
                      ? "রেড ফ্ল্যাগ রিপোর্ট"
                      : "Red Flag Report"}
                </span>
                <h3 className="mt-2 font-display text-xl font-bold text-white">{flagModal.placeName}</h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  {flagModal.flagType === "green"
                    ? lang === "bn"
                      ? "তথ্য সঠিক বা ইফতার ভালো হলে একটি রিভিউ দিন (ঐচ্ছিক)।"
                      : "Confirm this spot or leave a quick review (optional)."
                    : lang === "bn"
                      ? "তথ্য ভুল হলে বা ইফতার না থাকলে কারণ লিখুন (ঐচ্ছিক)।"
                      : "Report wrong info or missing Iftar (optional reason)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFlagModal(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitFlag} className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(flagModal.flagType === "green"
                  ? lang === "bn"
                    ? ["খাবার খুব ভালো", "সময় একদম ঠিক", "সবার জন্য উন্মুক্ত"]
                    : ["Great Iftar!", "Accurate info", "Open for all"]
                  : lang === "bn"
                    ? ["এখানে ইফতার নেই", "ভুল লোকেশন", "সময় পরিবর্তন হয়েছে"]
                    : ["No Iftar here", "Wrong location", "Timing changed"]
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFlagComment(preset)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      flagComment === preset
                        ? flagModal.flagType === "green"
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                          : "border-rose-400 bg-rose-500/25 text-rose-200"
                        : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                maxLength={240}
                value={flagComment}
                onChange={(e) => setFlagComment(e.target.value)}
                placeholder={
                  flagModal.flagType === "green"
                    ? lang === "bn"
                      ? "যেমন: প্রতিদিন ভালো ইফতার দেয়, পরিবেশ সুন্দর..."
                      : "e.g. Good food and well organized..."
                    : lang === "bn"
                      ? "যেমন: এখানে এখন ইফতার দেওয়া হচ্ছে না..."
                      : "e.g. Free Iftar is not available here..."
                }
                className="w-full rounded-xl border border-white/15 bg-brand-deep/85 p-3 text-xs text-white placeholder:text-slate-500 focus:border-brand-gold/50 focus:outline-none"
              />

              <button
                type="submit"
                disabled={flagSubmitting}
                className={`mt-1 w-full rounded-xl py-3 text-xs font-bold uppercase tracking-[0.18em] transition disabled:opacity-50 ${
                  flagModal.flagType === "green"
                    ? "bg-emerald-500 text-brand-deep hover:bg-emerald-400"
                    : "bg-rose-500 text-white hover:bg-rose-400"
                }`}
              >
                {flagSubmitting
                  ? lang === "bn"
                    ? "সাবমিট হচ্ছে..."
                    : "Submitting..."
                  : flagModal.flagType === "green"
                    ? lang === "bn"
                      ? "গ্রিন ফ্ল্যাগ দিন"
                      : "Submit Green Flag"
                    : lang === "bn"
                      ? "রেড ফ্ল্যাগ রিপোর্ট করুন"
                      : "Submit Red Flag"}
              </button>
            </form>
          </div>
        </div>
      )}
      <IftarPosterModal
        place={posterPlace}
        lang={lang}
        onClose={() => setPosterPlace(null)}
      />
    </main>
  );
}
