"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { FiClock, FiCoffee, FiGift, FiHeart, FiMapPin, FiMoon, FiUsers } from "react-icons/fi";
import { useLang } from "../lib/i18n";

function ChangeView({ center, places }: { center: [number, number]; places: MapPlace[] }) {
  const map = useMap();
  useEffect(() => {
    // If filtered to a small set (e.g. Free Iftar) and pins are outside immediate zoom, fit bounds
    if (places.length > 0 && places.length <= 12) {
      const bounds = L.latLngBounds([center, ...places.map((p) => [p.lat, p.lon] as [number, number])]);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14, animate: true });
    } else {
      map.setView(center);
    }
  }, [center, places, map]);
  return null;
}

export type MapPlace = {
  id: string | number;
  lat: number;
  lon: number;
  name: string;
  type: "mosque" | "taraweeh" | "free_iftar" | "free_sehri" | "charity_event" | "halal";
  distance?: number;
  verified?: boolean;
  address?: string;
  taraweehTime?: string;
  iftarNote?: string;
  eventDate?: string;
  distributionTime?: string;
  googleMapsUrl?: string;
  photoUrl?: string;
  availabilityStatus?: "available" | "limited" | "almost_finished" | "completed";
  iftarMenu?: string;
  availableFor?: "everyone" | "students" | "travelers";
  volunteerNeeded?: boolean;
};

type MapProps = {
  center: [number, number];
  places: MapPlace[];
};

function createPinIcon(bgColor: string, ringColor: string, label: string) {
  return L.divIcon({
    className: "",
    iconSize: [30, 38],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:28px;height:28px;border-radius:9999px;background:${bgColor};border:2.5px solid ${ringColor};box-shadow:0 4px 12px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#071B1B;font-weight:800;font-size:12px;">
          ${label}
        </div>
        <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${ringColor};margin-top:-1px;"></div>
      </div>
    `
  });
}

const mosqueIcon = createPinIcon(
  "#66C3B1",
  "#E3C17A",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`
);
const taraweehIcon = createPinIcon(
  "#FCD34D",
  "#071B1B",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`
);
const iftarIcon = createPinIcon(
  "#34D399",
  "#FCD34D",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"></polyline><rect x="2" y="7" width="20" height="5"></rect><line x1="12" y1="22" x2="12" y2="7"></line></svg>`
);
const sehriIcon = createPinIcon(
  "#38BDF8",
  "#071B1B",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path></svg>`
);
const eventIcon = createPinIcon(
  "#A78BFA",
  "#071B1B",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>`
);
const halalIcon = createPinIcon(
  "#F59E0B",
  "#071B1B",
  `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`
);

const userIcon = L.divIcon({
  className: "",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12],
  html: `
    <div style="width:22px;height:22px;border-radius:9999px;background:rgba(102,195,177,0.3);display:flex;align-items:center;justify-content:center;">
      <div style="width:12px;height:12px;border-radius:9999px;background:#66C3B1;border:2.5px solid #ffffff;box-shadow:0 0 10px rgba(102,195,177,0.9);"></div>
    </div>
  `
});

export default function Map({ center, places }: MapProps) {
  const { lang } = useLang();

  const getIcon = (type: MapPlace["type"]) => {
    if (type === "taraweeh") return taraweehIcon;
    if (type === "free_iftar") return iftarIcon;
    if (type === "free_sehri") return sehriIcon;
    if (type === "charity_event") return eventIcon;
    if (type === "halal") return halalIcon;
    return mosqueIcon;
  };

  const getTypeLabel = (type: MapPlace["type"]) => {
    if (type === "mosque") return lang === "bn" ? "মসজিদ" : "Mosque";
    if (type === "taraweeh") return lang === "bn" ? "তারাবিহ" : "Taraweeh";
    if (type === "free_iftar") return lang === "bn" ? "ফ্রি ইফতার" : "Free Iftar";
    if (type === "free_sehri") return lang === "bn" ? "ফ্রি সেহরি" : "Free Sehri";
    if (type === "charity_event") return lang === "bn" ? "কমিউনিটি ইভেন্ট" : "Community Event";
    return lang === "bn" ? "হালাল খাবার" : "Halal Food";
  };

  return (
    <div className="relative z-0 h-full w-full overflow-hidden rounded-3xl border border-brand-gold/25 shadow-2xl">
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={true}
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <ChangeView center={center} places={places} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={center} icon={userIcon}>
          <Popup>
            <div className="font-sans text-xs font-semibold">
              {lang === "bn" ? "আপনার অবস্থান" : "Your Location"}
            </div>
          </Popup>
        </Marker>

        {places.map((place) => (
          <Marker
            key={`${place.type}-${place.id}`}
            position={[place.lat, place.lon]}
            icon={getIcon(place.type)}
            zIndexOffset={place.type === "free_iftar" ? 1000 : place.verified ? 500 : 0}
          >
            <Popup>
              <div className="min-w-[235px] max-w-[270px] space-y-2.5 font-sans">
                <div className="flex items-start gap-2.5">
                  {place.photoUrl ? (
                    <img
                      src={place.photoUrl}
                      alt={place.name}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-amber-300">
                      {place.type === "free_iftar" ? (
                        <FiGift className="h-5 w-5" />
                      ) : place.type === "free_sehri" ? (
                        <FiCoffee className="h-5 w-5" />
                      ) : place.type === "taraweeh" ? (
                        <FiMoon className="h-5 w-5" />
                      ) : place.type === "charity_event" ? (
                        <FiUsers className="h-5 w-5" />
                      ) : place.type === "halal" ? (
                        <FiHeart className="h-5 w-5" />
                      ) : (
                        <FiMapPin className="h-5 w-5" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase text-emerald-800">
                        {getTypeLabel(place.type)}
                      </span>
                      {place.availabilityStatus && place.type === "free_iftar" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                            place.availabilityStatus === "available"
                              ? "bg-emerald-600 text-white"
                              : place.availabilityStatus === "limited" ||
                                  place.availabilityStatus === "almost_finished"
                                ? "bg-amber-500 text-white"
                                : "bg-slate-600 text-white"
                          }`}
                        >
                          {place.availabilityStatus === "available"
                            ? "Available"
                            : place.availabilityStatus === "limited" ||
                                place.availabilityStatus === "almost_finished"
                              ? "Limited"
                              : "Completed"}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                      {place.name} {place.verified ? "✓" : ""}
                    </h3>
                  </div>
                </div>

                <div className="space-y-0.5 text-[11px] text-slate-600">
                  {place.address && (
                    <p className="flex items-center gap-1 truncate">
                      <FiMapPin className="h-3 w-3 shrink-0 text-emerald-700" />
                      <span className="truncate">{place.address}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-1 font-medium text-slate-700">
                    {typeof place.distance === "number" ? <span>{place.distance.toFixed(1)} km</span> : null}
                    {place.distributionTime ? (
                      <span className="inline-flex items-center gap-1">
                        {typeof place.distance === "number" ? "•" : null}
                        <FiClock className="h-3 w-3 shrink-0 text-emerald-700" />
                        <span>{place.distributionTime}</span>
                      </span>
                    ) : null}
                  </p>
                </div>

                {place.iftarMenu && (
                  <p className="flex items-center gap-1 truncate rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-900">
                    <FiGift className="h-3 w-3 shrink-0 text-emerald-700" />
                    <span className="truncate">{place.iftarMenu}</span>
                  </p>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <span className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                    {place.eventDate ? place.eventDate : lang === "bn" ? "প্রতিদিন" : "Daily"}
                  </span>
                  <a
                    href={
                      place.googleMapsUrl ||
                      `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#ffffff" }}
                    className="inline-flex items-center justify-center rounded-full bg-emerald-700 px-3 py-1.5 text-[11px] font-bold no-underline transition hover:bg-emerald-800"
                  >
                    {lang === "bn" ? "দিকনির্দেশনা →" : "Directions →"}
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
