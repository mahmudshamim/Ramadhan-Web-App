import { NextResponse } from "next/server";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];

type OverpassElement = {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type NominatimItem = {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  const radiusKm = Math.min(Math.max(Number(searchParams.get("radius") || 5), 1), 25);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "Invalid coordinates." }, { status: 400 });
  }

  const radiusMeters = Math.round(radiusKm * 1000);
  const query = `
    [out:json][timeout:18];
    (
      nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lon});
      nwr["building"="mosque"](around:${radiusMeters},${lat},${lon});
      nwr["diet:halal"="yes"](around:${radiusMeters},${lat},${lon});
      nwr["cuisine"~"halal",i](around:${radiusMeters},${lat},${lon});
    );
    out center;
  `;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "R-Ramadhan/1.0 (https://github.com/mahmudshamim/Ramadhan-Web-App)"
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) continue;
      const data = (await response.json()) as { elements?: OverpassElement[] };
      if (Array.isArray(data.elements)) {
        return NextResponse.json({ elements: data.elements, source: "overpass" });
      }
    } catch {
      // Try next mirror
    }
  }

  // Fallback to Nominatim bounding box search if all Overpass mirrors fail
  try {
    const delta = radiusKm / 111;
    const viewbox = `${lon - delta},${lat + delta},${lon + delta},${lat - delta}`;
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=mosque&format=json&limit=25&bounded=1&viewbox=${encodeURIComponent(viewbox)}`;
    const nomRes = await fetch(nomUrl, {
      headers: {
        "User-Agent": "R-Ramadhan/1.0 (https://github.com/mahmudshamim/Ramadhan-Web-App)"
      },
      signal: AbortSignal.timeout(8000)
    });
    if (nomRes.ok) {
      const items = (await nomRes.json()) as NominatimItem[];
      const elements: OverpassElement[] = items.map((item) => ({
        id: item.place_id,
        lat: Number(item.lat),
        lon: Number(item.lon),
        tags: {
          amenity: "place_of_worship",
          religion: "muslim",
          name: item.name || item.display_name.split(",")[0]
        }
      }));
      return NextResponse.json({ elements, source: "nominatim" });
    }
  } catch {
    // Both failed
  }

  return NextResponse.json(
    { error: "Could not reach map servers.", elements: [] },
    { status: 502 }
  );
}
