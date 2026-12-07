export type RamadanDay = {
  gregorianDate: string;
  weekday: string;
  hijriDay: number;
  fajr: string;
  maghrib: string;
};
export function getUpcomingRamadanHijriYear(date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      year: "numeric",
      month: "numeric"
    }).formatToParts(date);
    const year = Number(parts.find((part) => part.type === "year")?.value);
    const month = Number(parts.find((part) => part.type === "month")?.value);

    if (Number.isInteger(year) && Number.isInteger(month)) {
      return month >= 10 ? year + 1 : year;
    }
  } catch {
    // Fall through to the Gregorian-year approximation.
  }

  return date.getFullYear() - 579;
}

export function getRamadanCalendarCacheKey(
  hijriYear: number,
  latitude: number,
  longitude: number,
  school: 0 | 1,
  adjustment = 0
) {
  return `ramadan-calendar-v2:${hijriYear}:${latitude.toFixed(3)}:${longitude.toFixed(3)}:${school}:${adjustment}`;
}

function sanitizeTime(value: string) {
  return value.split(" ")[0];
}

type HijriCalendarApiDay = {
  date?: {
    gregorian?: { date?: string; weekday?: { en?: string } };
    hijri?: { day?: string | number };
  };
  timings?: { Fajr?: string; Maghrib?: string };
};

async function fetchHijriMonth(
  latitude: number,
  longitude: number,
  hijriYear: number,
  hijriMonth: number,
  school: 0 | 1
): Promise<HijriCalendarApiDay[]> {
  const url = new URL(`https://api.aladhan.com/v1/hijriCalendar/${hijriYear}/${hijriMonth}`);
  url.searchParams.set("latitude", latitude.toString());
  url.searchParams.set("longitude", longitude.toString());
  url.searchParams.set("method", "2");
  url.searchParams.set("school", school.toString());

  const response = await fetch(url.toString());
  if (!response.ok) throw new Error("Failed to fetch Hijri calendar");
  const data = await response.json() as { data?: HijriCalendarApiDay[] };
  return data.data ?? [];
}

function getAdjacentHijriMonth(year: number, month: number, offset: -1 | 1) {
  const monthIndex = month - 1 + offset;
  return {
    year: year + Math.floor(monthIndex / 12),
    month: ((monthIndex % 12) + 12) % 12 + 1
  };
}

function toRamadanDay(day: HijriCalendarApiDay, hijriDay: number): RamadanDay {
  return {
    gregorianDate: day.date?.gregorian?.date ?? "",
    weekday: day.date?.gregorian?.weekday?.en ?? "",
    hijriDay,
    fajr: sanitizeTime(day.timings?.Fajr ?? "05:00"),
    maghrib: sanitizeTime(day.timings?.Maghrib ?? "18:00")
  };
}

export async function fetchHijriCalendar(params: {
  latitude: number;
  longitude: number;
  hijriYear: number;
  hijriMonth: number;
  school: 0 | 1;
  adjustment?: number;
}) {
  const adjustment = params.adjustment ?? 0;
  if (!Number.isInteger(adjustment) || adjustment < -1 || adjustment > 1) {
    throw new Error("Hijri calendar adjustment must be -1, 0, or 1");
  }

  const ramadanDays = await fetchHijriMonth(
    params.latitude,
    params.longitude,
    params.hijriYear,
    params.hijriMonth,
    params.school
  );
  if (ramadanDays.length === 0) return [];

  if (adjustment === 0) {
    return ramadanDays.map((day, index) =>
      toRamadanDay(day, Number(day.date?.hijri?.day ?? index + 1))
    );
  }

  const adjacentMonth = getAdjacentHijriMonth(
    params.hijriYear,
    params.hijriMonth,
    adjustment < 0 ? 1 : -1
  );
  const adjacentDays = await fetchHijriMonth(
    params.latitude,
    params.longitude,
    adjacentMonth.year,
    adjacentMonth.month,
    params.school
  );

  if (adjustment < 0) {
    const shiftedDays = ramadanDays.slice(1).map((day, index) =>
      toRamadanDay(day, Number(day.date?.hijri?.day ?? index + 2) - 1)
    );
    if (adjacentDays[0]) shiftedDays.push(toRamadanDay(adjacentDays[0], ramadanDays.length));
    return shiftedDays;
  }

  const shiftedDays = ramadanDays.slice(0, -1).map((day, index) =>
    toRamadanDay(day, Number(day.date?.hijri?.day ?? index + 1) + 1)
  );
  const lastPreviousDay = adjacentDays[adjacentDays.length - 1];
  if (lastPreviousDay) shiftedDays.unshift(toRamadanDay(lastPreviousDay, 1));
  return shiftedDays;

}
