"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useLang } from "../lib/i18n";

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

export type MapPlace = {
  id: number;
  lat: number;
  lon: number;
  name: string;
  type: "mosque" | "halal";
  distance?: number;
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
const halalIcon = createPinIcon("#FCD34D", "#071B1B", "🍽");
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

  return (
    <div className="relative z-0 h-full w-full overflow-hidden rounded-3xl border border-brand-gold/25 shadow-2xl">
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={true}
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <ChangeView center={center} />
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
            icon={place.type === "mosque" ? mosqueIcon : halalIcon}
          >
            <Popup>
              <div className="font-sans">
                <h3 className="text-sm font-bold text-slate-900">{place.name}</h3>
                <p className="text-xs capitalize text-slate-600">
                  {place.type === "mosque"
                    ? lang === "bn"
                      ? "মসজিদ"
                      : "Mosque"
                    : lang === "bn"
                      ? "হালাল খাবার"
                      : "Halal Food"}
                  {typeof place.distance === "number" ? ` • ${place.distance.toFixed(1)} km` : ""}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
