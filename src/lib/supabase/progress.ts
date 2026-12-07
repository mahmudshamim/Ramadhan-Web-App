import type { SupabaseClient } from "@supabase/supabase-js";

export const SYNCABLE_PROGRESS_KEYS = [
  "rramadhan_settings_v1",
  "rramadhan_daily_tracker_v1",
  "rramadhan_ibadat_v1",
  "rramadhan_quran_khatam_v1",
  "rramadhan_ayah_bookmarks",
  "rramadhan_water_v1"
] as const;

export function isSyncableProgressKey(key: string) {
  return (SYNCABLE_PROGRESS_KEYS as readonly string[]).includes(key);
}

function readLocalProgress() {
  const progress: Record<string, unknown> = {};
  for (const key of SYNCABLE_PROGRESS_KEYS) {
    const value = window.localStorage.getItem(key);
    if (!value) continue;
    try {
      progress[key] = JSON.parse(value);
    } catch {
      // Ignore malformed local data and leave it untouched.
    }
  }
  return progress;
}

function mergeValue(key: string, remoteValue: unknown, localValue: unknown) {
  if (remoteValue === undefined) return localValue;
  if (localValue === undefined) return remoteValue;

  if (key === "rramadhan_ayah_bookmarks" && Array.isArray(remoteValue) && Array.isArray(localValue)) {
    return Array.from(new Set([...remoteValue, ...localValue]));
  }

  if (Array.isArray(remoteValue) && Array.isArray(localValue)) {
    const datedEntries = [...remoteValue, ...localValue].every(
      (entry) => entry && typeof entry === "object" && "date" in entry
    );
    if (datedEntries) {
      const entriesByDate = new Map<string, Record<string, unknown>>();
      for (const entry of [...remoteValue, ...localValue] as Array<Record<string, unknown>>) {
        entriesByDate.set(String(entry.date), { ...entriesByDate.get(String(entry.date)), ...entry });
      }
      return Array.from(entriesByDate.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    }
  }

  if (key === "rramadhan_quran_khatam_v1" && typeof remoteValue === "object" && typeof localValue === "object") {
    const remotePlan = remoteValue as Record<string, unknown>;
    const localPlan = localValue as Record<string, unknown>;
    return {
      ...remotePlan,
      ...localPlan,
      pagesReadByDate: {
        ...((remotePlan.pagesReadByDate as Record<string, number>) ?? {}),
        ...((localPlan.pagesReadByDate as Record<string, number>) ?? {})
      }
    };
  }

  if (typeof remoteValue === "object" && typeof localValue === "object" && !Array.isArray(remoteValue) && !Array.isArray(localValue)) {
    return { ...(remoteValue as object), ...(localValue as object) };
  }

  return localValue;
}

export async function syncLocalProgress(client: SupabaseClient, userId: string) {
  const localProgress = readLocalProgress();
  const { data: remoteRow, error: readError } = await client
    .from("user_progress")
    .select("data")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) return false;

  const remoteProgress = (remoteRow?.data ?? {}) as Record<string, unknown>;
  const mergedProgress: Record<string, unknown> = {};
  for (const key of SYNCABLE_PROGRESS_KEYS) {
    const merged = mergeValue(key, remoteProgress[key], localProgress[key]);
    if (merged === undefined) continue;
    mergedProgress[key] = merged;
    window.localStorage.setItem(key, JSON.stringify(merged));
  }

  const { error: writeError } = await client.from("user_progress").upsert({
    user_id: userId,
    data: mergedProgress,
    updated_at: new Date().toISOString()
  });
  return !writeError;
}
