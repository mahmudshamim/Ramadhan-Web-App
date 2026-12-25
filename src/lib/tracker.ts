import { getLocalDateKey, loadJSON, saveJSON } from "./storage";

export type DailyIbadat = {
  date: string;
  roza: boolean;
  quran: boolean;
  dua: boolean;
};

const KEY = "rramadhan_ibadat_v1";

export function getTodayKey(date = new Date()) {
  return getLocalDateKey(date);
}

// The Dashboard checklist is what users actually tick; it stores a superset of DailyIbadat.
const DASHBOARD_TRACKER_KEY = "rramadhan_daily_tracker_v1";

export function loadIbadat(): DailyIbadat[] {
  const legacy = loadJSON<DailyIbadat[]>(KEY) ?? [];
  const dashboard = loadJSON<DailyIbadat[]>(DASHBOARD_TRACKER_KEY) ?? [];
  const byDate = new Map<string, DailyIbadat>();
  for (const entry of [...legacy, ...dashboard]) {
    if (!entry?.date) continue;
    byDate.set(entry.date, {
      date: entry.date,
      roza: Boolean(entry.roza),
      quran: Boolean(entry.quran),
      dua: Boolean(entry.dua)
    });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function saveIbadat(entries: DailyIbadat[]) {
  saveJSON(KEY, entries);
}

export function upsertToday(update: Partial<DailyIbadat>, date = new Date()) {
  const key = getTodayKey(date);
  const all = loadIbadat();
  const existing = all.find((item) => item.date === key) ?? {
    date: key,
    roza: false,
    quran: false,
    dua: false
  };
  const next = { ...existing, ...update };
  const filtered = all.filter((item) => item.date !== key);
  const result = [...filtered, next].sort((a, b) => a.date.localeCompare(b.date));
  saveIbadat(result);
  return next;
}

export function computeStreak(entries: DailyIbadat[]) {
  const fasted = new Set(entries.filter((e) => e.roza).map((e) => e.date));
  const cursor = new Date();
  // Today not ticked yet shouldn't wipe a running streak; count back from yesterday
  if (!fasted.has(getTodayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (fasted.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function isDailyComplete(entry: DailyIbadat) {
  return entry.roza && entry.quran && entry.dua;
}
