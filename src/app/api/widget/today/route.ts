import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import {
  BANGLADESH_64_DISTRICTS,
  findDistrictByName,
  findNearestDistrict
} from "../../../../lib/cities";
import { fetchPrayerTimes, formatTo12Hour, shiftTime } from "../../../../lib/prayerTime";
import { getOfficialRamadan2027 } from "../../../../lib/ramadan2027";

export const dynamic = "force-dynamic";

function getDhakaNow(): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  ddmmyyyy: string;
  weekday: string;
  dateObj: Date;
} {
  // Convert current UTC time to Asia/Dhaka (UTC+6, no DST)
  const nowUtcMs = Date.now();
  const dhakaMs = nowUtcMs + 6 * 60 * 60 * 1000;
  const d = new Date(dhakaMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  return {
    year,
    month,
    day,
    hour,
    minute,
    ddmmyyyy: `${dd}-${mm}-${year}`,
    weekday: weekdays[d.getUTCDay()] ?? "Monday",
    dateObj: new Date(Date.UTC(year, month - 1, day))
  };
}

function toMinutes(time24: string): number {
  const [h, m] = time24.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const districtParam = searchParams.get("district");
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");
  const adjustRaw = Number(searchParams.get("adjust") ?? "0");
  const adjust: -1 | 0 | 1 = adjustRaw === -1 ? -1 : adjustRaw === 1 ? 1 : 0;

  let district = findDistrictByName(districtParam ?? undefined);
  if (!district && latParam && lonParam) {
    const lat = Number(latParam);
    const lon = Number(lonParam);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      district = findNearestDistrict(lat, lon);
    }
  }
  if (!district) {
    district = BANGLADESH_64_DISTRICTS[0]; // Dhaka default
  }

  const now = getDhakaNow();
  const official2027 = getOfficialRamadan2027(district, adjust);
  const ramadanMatch = official2027.find((row) => row.gregorianDate === now.ddmmyyyy);

  let sehriEnd = "";
  let fajr = "";
  let iftar = "";
  let dhuhr: string | undefined;
  let asr: string | undefined;
  let isha: string | undefined;
  let source = "Islamic Foundation Bangladesh (1448H)";

  if (ramadanMatch) {
    sehriEnd = ramadanMatch.sehri;
    fajr = ramadanMatch.fajr;
    iftar = ramadanMatch.iftar;
    try {
      const prayer = await fetchPrayerTimes(district.lat, district.lon, now.dateObj, 1);
      dhuhr = prayer.timings.Dhuhr ?? "12:12";
      asr = prayer.timings.Asr ?? "16:20";
      isha = prayer.timings.Isha ?? "19:22";
    } catch {
      dhuhr = "12:12";
      asr = "16:20";
      isha = "19:22";
    }
  } else {
    source = "Aladhan (District Tuned)";
    try {
      const prayer = await fetchPrayerTimes(district.lat, district.lon, now.dateObj, 1);
      fajr = shiftTime(prayer.timings.Fajr, district.sehriOffsetMin);
      sehriEnd = shiftTime(fajr, -3);
      iftar = shiftTime(prayer.timings.Maghrib, district.iftarOffsetMin);
      dhuhr = prayer.timings.Dhuhr ?? "12:00";
      asr = prayer.timings.Asr ?? "15:45";
      isha = prayer.timings.Isha ?? "18:30";
    } catch {
      fajr = shiftTime("05:15", district.sehriOffsetMin);
      sehriEnd = shiftTime(fajr, -3);
      iftar = shiftTime("17:55", district.iftarOffsetMin);
      dhuhr = "12:00";
      asr = "15:45";
      isha = "18:30";
    }
  }

  const nowMin = now.hour * 60 + now.minute;
  const sehriMin = toMinutes(sehriEnd);
  const iftarMin = toMinutes(iftar);

  let nextType: "sehri" | "iftar" = "iftar";
  let targetTime24 = iftar;
  let remainingMinutes = 0;

  if (nowMin < sehriMin) {
    nextType = "sehri";
    targetTime24 = sehriEnd;
    remainingMinutes = sehriMin - nowMin;
  } else if (nowMin < iftarMin) {
    nextType = "iftar";
    targetTime24 = iftar;
    remainingMinutes = iftarMin - nowMin;
  } else {
    nextType = "sehri";
    targetTime24 = sehriEnd;
    remainingMinutes = 24 * 60 - nowMin + sehriMin;
  }

  let dailyName: {
    id: number;
    arabic: string;
    transliteration: string;
    en_meaning: string;
    bn_meaning: string;
  } | null = null;
  let dailyDua: {
    title: { en: string; bn: string };
    arabic: string;
    transliteration: { en: string; bn: string };
    translation: { en: string; bn: string };
  } | null = null;

  try {
    const namesPath = path.join(process.cwd(), "public/data/names.json");
    const namesRaw = JSON.parse(fs.readFileSync(namesPath, "utf-8")) as Array<{
      id: number;
      arabic: string;
      transliteration: string;
      en_meaning: string;
      bn_meaning: string;
    }>;
    if (namesRaw.length > 0) {
      dailyName = namesRaw[now.day % namesRaw.length];
    }
  } catch {
    // Ignore optional JSON read error
  }

  try {
    const duasPath = path.join(process.cwd(), "public/data/duas.json");
    const duasRaw = JSON.parse(fs.readFileSync(duasPath, "utf-8")) as {
      seheri?: typeof dailyDua;
      iftar?: typeof dailyDua;
    };
    dailyDua = (nextType === "sehri" ? duasRaw.seheri : duasRaw.iftar) ?? null;
  } catch {
    // Ignore optional JSON read error
  }

  return NextResponse.json(
    {
      app: "R-Ramadhan",
      district: {
        name: district.name,
        bnName: district.bnName,
        division: district.division,
        sehriOffsetMin: district.sehriOffsetMin,
        iftarOffsetMin: district.iftarOffsetMin
      },
      date: {
        gregorian: now.ddmmyyyy,
        weekday: now.weekday,
        ramadanDay: ramadanMatch?.hijriDay ?? null,
        isRamadan2027: Boolean(ramadanMatch)
      },
      timings: {
        sehriEnd,
        sehriEnd12: formatTo12Hour(sehriEnd, "en"),
        fajr,
        fajr12: formatTo12Hour(fajr, "en"),
        iftar,
        iftar12: formatTo12Hour(iftar, "en"),
        dhuhr,
        dhuhr12: dhuhr ? formatTo12Hour(dhuhr, "en") : "12:12 PM",
        asr,
        asr12: asr ? formatTo12Hour(asr, "en") : "4:20 PM",
        isha,
        isha12: isha ? formatTo12Hour(isha, "en") : "7:22 PM"
      },
      nextEvent: {
        type: nextType,
        label: nextType === "sehri" ? "Sehri Ends" : "Iftar Time",
        labelBn: nextType === "sehri" ? "সাহরীর শেষ সময়" : "ইফতারের সময়",
        targetTime24,
        targetTime12: formatTo12Hour(targetTime24, "en"),
        remainingMinutes
      },
      dailyName,
      dailyDua,
      source
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
      }
    }
  );
}
