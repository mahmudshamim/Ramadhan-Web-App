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

export async function searchLocations(query: string, language: "en" | "bn") {
  const normalizedQuery = query.trim().replace(/\s+/g, " ");
  const cacheKey = `${language}:${normalizedQuery.toLocaleLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", normalizedQuery);
  url.searchParams.set("limit", "5");
  url.searchParams.set("lang", language);

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Location lookup failed");

  const data = await response.json() as {
    features: Array<{
      geometry: { coordinates: [number, number] };
      properties: {
        osm_id?: number;
        name?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    }>;
  };

  const results = data.features.map((feature, index) => {
    const properties = feature.properties;
    const locality = properties.city ?? properties.town ?? properties.village ?? properties.name;
    const parts = [locality, properties.state, properties.country].filter(Boolean);
    const displayName = parts.join(", ");

    return {
      place_id: properties.osm_id ?? index,
      name: properties.name,
      display_name: displayName,
      lat: feature.geometry.coordinates[1].toString(),
      lon: feature.geometry.coordinates[0].toString(),
      address: {
        city: locality,
        state: properties.state,
        country: properties.country
      }
    } as GeocodedLocation;
  });

  searchCache.set(cacheKey, results);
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