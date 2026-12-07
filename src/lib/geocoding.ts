export type GeocodedLocation = {
  place_id: number;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};

const NOMINATIM_URL = process.env.NEXT_PUBLIC_NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const searchCache = new Map<string, GeocodedLocation[]>();
const reverseCache = new Map<string, GeocodedLocation>();
let lastRequestAt = 0;
let requestQueue = Promise.resolve();

async function requestNominatim<T>(path: string, params: Record<string, string>): Promise<T> {
  const previousRequest = requestQueue;
  let releaseRequest: () => void = () => {};
  requestQueue = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await previousRequest;

  try {
    const delay = Math.max(0, 1100 - (Date.now() - lastRequestAt));
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    const url = new URL(path, `${NOMINATIM_URL.replace(/\/+$/, "")}/`);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    lastRequestAt = Date.now();

    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Location lookup failed");
    return response.json() as Promise<T>;
  } finally {
    releaseRequest();
  }
}

async function searchWithPhoton(query: string): Promise<GeocodedLocation[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "6");
  // Photon only supports default, en, de, fr, it (passing "bn" returns 400 Bad Request)
  url.searchParams.set("lang", "en");

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Photon lookup failed");

  const data = (await response.json()) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        osm_id?: number;
        name?: string;
        city?: string;
        town?: string;
        village?: string;
        county?: string;
        state?: string;
        country?: string;
      };
    }>;
  };

  return (data.features ?? [])
    .filter((f) => Array.isArray(f.geometry?.coordinates) && f.geometry!.coordinates!.length >= 2)
    .map((feature, index) => {
      const properties = feature.properties ?? {};
      const locality =
        properties.city ??
        properties.town ??
        properties.village ??
        properties.county ??
        properties.name;
      const parts = [locality, properties.state, properties.country].filter(Boolean);
      const displayName = parts.join(", ") || properties.name || "Unknown location";

      return {
        place_id: (properties.osm_id ?? 1000) * 100 + index,
        name: properties.name,
        display_name: displayName,
        lat: feature.geometry!.coordinates![1].toString(),
        lon: feature.geometry!.coordinates![0].toString(),
        address: {
          city: locality,
          state: properties.state,
          country: properties.country
        }
      } satisfies GeocodedLocation;
    });
}

async function searchWithOpenMeteo(query: string, language: "en" | "bn"): Promise<GeocodedLocation[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", language);
  url.searchParams.set("format", "json");

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Open-Meteo geocoding failed");

  const data = (await response.json()) as {
    results?: Array<{
      id: number;
      name: string;
      latitude: number;
      longitude: number;
      admin1?: string;
      country?: string;
    }>;
  };

  return (data.results ?? []).map((item, index) => {
    const parts = [item.name, item.admin1, item.country].filter(Boolean);
    return {
      place_id: item.id ?? index + 1,
      name: item.name,
      display_name: parts.join(", "),
      lat: item.latitude.toString(),
      lon: item.longitude.toString(),
      address: {
        city: item.name,
        state: item.admin1,
        country: item.country
      }
    } satisfies GeocodedLocation;
  });
}

export async function searchLocations(query: string, language: "en" | "bn") {
  const normalizedQuery = query.trim().replace(/\s+/g, " ");
  if (normalizedQuery.length < 2) return [];

  const cacheKey = `${language}:${normalizedQuery.toLocaleLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  let results: GeocodedLocation[] = [];

  // 1. Try Photon (fast & detailed for towns/upazilas/districts)
  try {
    results = await searchWithPhoton(normalizedQuery);
  } catch {
    results = [];
  }

  // 2. Fallback to Open-Meteo Geocoding API (reliable, CORS-friendly, supports en & bn)
  if (results.length === 0) {
    try {
      results = await searchWithOpenMeteo(normalizedQuery, language);
    } catch {
      results = [];
    }
  }

  // 3. Final fallback to Nominatim
  if (results.length === 0) {
    try {
      results = await requestNominatim<GeocodedLocation[]>("search", {
        q: normalizedQuery,
        limit: "6",
        format: "jsonv2",
        addressdetails: "1",
        "accept-language": language === "bn" ? "bn,en" : "en"
      });
    } catch {
      throw new Error("Location lookup failed");
    }
  }

  if (results.length > 0) {
    searchCache.set(cacheKey, results);
  }
  return results;
}

export async function reverseGeocodeLocation(latitude: number, longitude: number, language: "en" | "bn") {
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}:${language}`;
  const cached = reverseCache.get(cacheKey);
  if (cached) return cached;

  const result = await requestNominatim<GeocodedLocation>("reverse", {
    lat: latitude.toString(),
    lon: longitude.toString(),
    zoom: "10",
    format: "jsonv2",
    addressdetails: "1",
    "accept-language": language === "bn" ? "bn,en" : "en"
  });
  reverseCache.set(cacheKey, result);
  return result;
}

export function getLocationLabel(location: GeocodedLocation) {
  const address = location.address;
  const locality = address?.city ?? address?.town ?? address?.village ?? address?.municipality ?? address?.county ?? location.name;
  if (locality && address?.country && locality.toLocaleLowerCase() === address.country.toLocaleLowerCase()) {
    return locality;
  }
  const parts = [locality, address?.country].filter(Boolean);
  return parts.length ? parts.join(", ") : location.display_name;
}

export function getLocationCity(location: GeocodedLocation) {
  const address = location.address;
  return address?.city ?? address?.town ?? address?.village ?? address?.municipality ?? location.name ?? location.display_name.split(",")[0].trim();
}
