import { BANGLADESH_64_DISTRICTS, type CityOption } from "./cities";
import { shiftTime } from "./prayerTime";

export type OfficialRamadanDay = {
  hijriDay: number;
  gregorianDate: string; // DD-MM-YYYY
  weekday: string;
  sehri: string; // HH:MM (24h)
  fajr: string; // HH:MM (24h)
  maghrib: string; // HH:MM (24h)
  iftar: string; // HH:MM (24h)
};

type RawDhakaDay = {
  hijriDay: number;
  isoDate: string; // YYYY-MM-DD
  sehri: string;
  fajr: string;
  iftar: string;
};

/**
 * Verified Islamic Foundation Bangladesh (Dhaka District) Timetable
 * Ramadan 1448 Hijri / 2027 CE (09 February 2027 – 10 March 2027)
 */
const IFB_DHAKA_2027_RAW: RawDhakaDay[] = [
  { hijriDay: 1, isoDate: "2027-02-09", sehri: "05:18", fajr: "05:21", iftar: "17:52" },
  { hijriDay: 2, isoDate: "2027-02-10", sehri: "05:17", fajr: "05:20", iftar: "17:52" },
  { hijriDay: 3, isoDate: "2027-02-11", sehri: "05:17", fajr: "05:20", iftar: "17:53" },
  { hijriDay: 4, isoDate: "2027-02-12", sehri: "05:16", fajr: "05:19", iftar: "17:53" },
  { hijriDay: 5, isoDate: "2027-02-13", sehri: "05:16", fajr: "05:19", iftar: "17:54" },
  { hijriDay: 6, isoDate: "2027-02-14", sehri: "05:15", fajr: "05:18", iftar: "17:55" },
  { hijriDay: 7, isoDate: "2027-02-15", sehri: "05:15", fajr: "05:18", iftar: "17:55" },
  { hijriDay: 8, isoDate: "2027-02-16", sehri: "05:14", fajr: "05:17", iftar: "17:56" },
  { hijriDay: 9, isoDate: "2027-02-17", sehri: "05:13", fajr: "05:17", iftar: "17:56" },
  { hijriDay: 10, isoDate: "2027-02-18", sehri: "05:13", fajr: "05:16", iftar: "17:57" },
  { hijriDay: 11, isoDate: "2027-02-19", sehri: "05:12", fajr: "05:15", iftar: "17:58" },
  { hijriDay: 12, isoDate: "2027-02-20", sehri: "05:11", fajr: "05:15", iftar: "17:58" },
  { hijriDay: 13, isoDate: "2027-02-21", sehri: "05:11", fajr: "05:14", iftar: "17:59" },
  { hijriDay: 14, isoDate: "2027-02-22", sehri: "05:10", fajr: "05:13", iftar: "17:59" },
  { hijriDay: 15, isoDate: "2027-02-23", sehri: "05:09", fajr: "05:12", iftar: "18:00" },
  { hijriDay: 16, isoDate: "2027-02-24", sehri: "05:09", fajr: "05:12", iftar: "18:00" },
  { hijriDay: 17, isoDate: "2027-02-25", sehri: "05:08", fajr: "05:11", iftar: "18:01" },
  { hijriDay: 18, isoDate: "2027-02-26", sehri: "05:07", fajr: "05:10", iftar: "18:01" },
  { hijriDay: 19, isoDate: "2027-02-27", sehri: "05:06", fajr: "05:09", iftar: "18:02" },
  { hijriDay: 20, isoDate: "2027-02-28", sehri: "05:06", fajr: "05:09", iftar: "18:02" },
  { hijriDay: 21, isoDate: "2027-03-01", sehri: "05:05", fajr: "05:08", iftar: "18:03" },
  { hijriDay: 22, isoDate: "2027-03-02", sehri: "05:04", fajr: "05:07", iftar: "18:03" },
  { hijriDay: 23, isoDate: "2027-03-03", sehri: "05:03", fajr: "05:06", iftar: "18:04" },
  { hijriDay: 24, isoDate: "2027-03-04", sehri: "05:02", fajr: "05:05", iftar: "18:04" },
  { hijriDay: 25, isoDate: "2027-03-05", sehri: "05:01", fajr: "05:04", iftar: "18:05" },
  { hijriDay: 26, isoDate: "2027-03-06", sehri: "05:00", fajr: "05:03", iftar: "18:05" },
  { hijriDay: 27, isoDate: "2027-03-07", sehri: "05:00", fajr: "05:02", iftar: "18:06" },
  { hijriDay: 28, isoDate: "2027-03-08", sehri: "04:59", fajr: "05:02", iftar: "18:06" },
  { hijriDay: 29, isoDate: "2027-03-09", sehri: "04:58", fajr: "05:01", iftar: "18:07" },
  { hijriDay: 30, isoDate: "2027-03-10", sehri: "04:57", fajr: "05:00", iftar: "18:07" }
];

const WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];

function shiftIsoDate(isoDate: string, deltaDays: number): { ddmmyyyy: string; weekday: string } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = dt.getUTCFullYear();
  return {
    ddmmyyyy: `${dd}-${mm}-${yyyy}`,
    weekday: WEEKDAYS_EN[dt.getUTCDay()] ?? "Monday"
  };
}

export function getOfficialRamadan2027(
  district: CityOption = BANGLADESH_64_DISTRICTS[0],
  moonSightingAdjust: -1 | 0 | 1 = 0
): OfficialRamadanDay[] {
  return IFB_DHAKA_2027_RAW.map((row) => {
    const { ddmmyyyy, weekday } = shiftIsoDate(row.isoDate, moonSightingAdjust);
    const shiftedIftar = shiftTime(row.iftar, district.iftarOffsetMin);
    return {
      hijriDay: row.hijriDay,
      gregorianDate: ddmmyyyy,
      weekday,
      sehri: shiftTime(row.sehri, district.sehriOffsetMin),
      fajr: shiftTime(row.fajr, district.sehriOffsetMin),
      maghrib: shiftedIftar,
      iftar: shiftedIftar
    };
  });
}
