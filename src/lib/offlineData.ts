import { openDB, type DBSchema, type IDBPDatabase } from "idb";

interface OfflineDataDB extends DBSchema {
  assets: {
    key: string;
    value: unknown;
  };
}

const DATABASE_NAME = "rramadhan-offline-v1";
let databasePromise: Promise<IDBPDatabase<OfflineDataDB>> | null = null;

function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDB<OfflineDataDB>(DATABASE_NAME, 1, {
      upgrade(database) {
        database.createObjectStore("assets");
      }
    });
  }
  return databasePromise;
}

export async function loadOfflineJSON<T>(key: string): Promise<T | null> {
  try {
    const database = await getDatabase();
    const cached = await database.get("assets", key);
    return cached === undefined ? null : cached as T;
  } catch {
    return null;
  }
}

export async function saveOfflineJSON<T>(key: string, value: T): Promise<void> {
  try {
    const database = await getDatabase();
    await database.put("assets", value, key);
  } catch {
    // Keep the caller's primary storage path usable when IndexedDB is unavailable.
  }
}

export async function fetchOfflineJSON<T>(key: string, url: string): Promise<T> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to load ${url}`);

    const data = await response.json() as T;
    await saveOfflineJSON(key, data);
    return data;
  } catch (networkError) {
    const cached = await loadOfflineJSON<T>(key);
    if (cached !== null) return cached;
    throw networkError;
  }
}