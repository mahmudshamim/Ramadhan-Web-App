"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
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

const mosqueIcon = createPinIcon("#66C3B1", "#E3C17A", "🕌");
const taraweehIcon = createPinIcon("#FCD34D", "#071B1B", "🌙");
const iftarIcon = createPinIcon("#34D399", "#FCD34D", "🍲");
const sehriIcon = createPinIcon("#38BDF8", "#071B1B", "🥣");
const eventIcon = createPinIcon("#A78BFA", "#071B1B", "🤝");
const halalIcon = createPinIcon("#F59E0B", "#071B1B", "🍽");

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
              <div className="min-w-[210px] max-w-[260px] space-y-1.5 font-sans">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                    {getTypeLabel(place.type)}
                  </span>
                  {place.availabilityStatus && place.type === "free_iftar" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        place.availabilityStatus === "available"
                          ? "bg-emerald-600 text-white"
                          : place.availabilityStatus === "limited" ||
                              place.availabilityStatus === "almost_finished"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-600 text-white"
                      }`}
                    >
                      {place.availabilityStatus === "available"
                        ? lang === "bn"
                          ? "Available • ইফতার আছে"
                          : "Available"
                        : place.availabilityStatus === "limited" ||
                            place.availabilityStatus === "almost_finished"
                          ? lang === "bn"
                            ? "Limited • খাবার সীমিত"
                            : "Limited"
                          : lang === "bn"
                            ? "Completed • শেষ"
                            : "Completed"}
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold leading-snug text-slate-900">
                  {place.name} {place.verified ? "✓" : ""}
                </h3>

                {place.address && <p className="text-[11px] text-slate-600">{place.address}</p>}

                <p className="text-[11px] font-medium text-slate-700">
                  {typeof place.distance === "number" ? `📍 ${place.distance.toFixed(1)} km` : ""}
                  {place.distributionTime ? ` • ⏰ ${place.distributionTime}` : ""}
                </p>

                {place.iftarMenu && (
                  <p className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-900">
                    🍽 {place.iftarMenu}
                  </p>
                )}

                {place.taraweehTime && (
                  <p className="text-[11px] font-semibold text-amber-700">
                    🌙 {lang === "bn" ? "তারাবিহ:" : "Taraweeh:"} {place.taraweehTime}
                  </p>
                )}

                {place.iftarNote && <p className="text-[11px] text-slate-700">{place.iftarNote}</p>}

                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {place.availableFor && place.availableFor !== "everyone" && (
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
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
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      🙋 {lang === "bn" ? "স্বেচ্ছাসেবক প্রয়োজন" : "Volunteer Needed"}
                    </span>
                  )}
                </div>

                <a
                  href={
                    place.googleMapsUrl ||
                    `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white no-underline hover:bg-emerald-800"
                >
                  {lang === "bn" ? "Google Maps দিকনির্দেশনা →" : "Get Directions →"}
                </a>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
