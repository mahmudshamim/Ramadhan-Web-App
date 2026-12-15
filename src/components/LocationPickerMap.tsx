"use client";

import { useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

type LocationPickerMapProps = {
  coords: [number, number];
  onChange: (coords: [number, number]) => void;
};

const pinIcon = L.divIcon({
  className: "",
  iconSize: [34, 42],
  iconAnchor: [17, 42],
  html: `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <div style="width:30px;height:30px;border-radius:9999px;background:#FCD34D;border:3px solid #071B1B;box-shadow:0 6px 16px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;color:#071B1B;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #071B1B;margin-top:-2px;"></div>
    </div>
  `
});

function RecenterMap({ coords }: { coords: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.panTo(coords, { animate: true });
  }, [coords, map]);
  return null;
}

function ClickHandler({ onChange }: { onChange: (coords: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      onChange([e.latlng.lat, e.latlng.lng]);
    }
  });
  return null;
}

export default function LocationPickerMap({ coords, onChange }: LocationPickerMapProps) {
  const markerRef = useRef<L.Marker | null>(null);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker) {
          const pos = marker.getLatLng();
          onChange([pos.lat, pos.lng]);
        }
      }
    }),
    [onChange]
  );

  return (
    <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-brand-gold/30 bg-brand-deep/80 sm:h-56">
      <MapContainer
        center={coords}
        zoom={15}
        scrollWheelZoom={true}
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap coords={coords} />
        <ClickHandler onChange={onChange} />
        <Marker
          draggable={true}
          position={coords}
          icon={pinIcon}
          ref={markerRef}
          eventHandlers={eventHandlers}
        />
      </MapContainer>
    </div>
  );
}
