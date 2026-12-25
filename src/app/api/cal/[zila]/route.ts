import { NextRequest, NextResponse } from "next/server";
import { BANGLADESH_64_DISTRICTS, findDistrictByName } from "../../../../lib/cities";
import { getOfficialRamadan2027 } from "../../../../lib/ramadan2027";
import { formatTo12Hour } from "../../../../lib/prayerTime";

export const dynamic = "force-dynamic";

function resolveDistrict(zilaSlug: string) {
  const decoded = decodeURIComponent(zilaSlug).replace(/-/g, " ").trim().toLowerCase();
  return (
    findDistrictByName(decoded) ??
    BANGLADESH_64_DISTRICTS.find(
      (d) =>
        d.name.toLowerCase().replace(/[^a-z0-9]/g, "") ===
        decoded.replace(/[^a-z0-9]/g, "")
    ) ??
    null
  );
}

/** Convert Asia/Dhaka (UTC+6) DD-MM-YYYY + HH:MM to iCalendar UTC string YYYYMMDDTHHMMSSZ */
function toIcsUtc(ddmmyyyy: string, time24: string): string {
  const [dd, mm, yyyy] = ddmmyyyy.split("-").map(Number);
  const [hh, min] = time24.split(":").map(Number);
  const utcMs = Date.UTC(yyyy, mm - 1, dd, (hh ?? 0) - 6, min ?? 0, 0);
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const h = String(dt.getUTCHours()).padStart(2, "0");
  const mi = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${y}${m}${d}T${h}${mi}00Z`;
}

function addMinutesUtc(ddmmyyyy: string, time24: string, addMin: number): string {
  const [dd, mm, yyyy] = ddmmyyyy.split("-").map(Number);
  const [hh, min] = time24.split(":").map(Number);
  const utcMs = Date.UTC(yyyy, mm - 1, dd, (hh ?? 0) - 6, (min ?? 0) + addMin, 0);
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const h = String(dt.getUTCHours()).padStart(2, "0");
  const mi = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${y}${m}${d}T${h}${mi}00Z`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ zila: string }> }
) {
  const { zila } = await context.params;
  const { searchParams } = new URL(req.url);
  const adjustRaw = Number(searchParams.get("adjust") ?? "0");
  const adjust: -1 | 0 | 1 = adjustRaw === -1 ? -1 : adjustRaw === 1 ? 1 : 0;

  const district = resolveDistrict(zila);
  if (!district) {
    // Don't silently serve Dhaka times for a mistyped district
    return NextResponse.json({ error: "Unknown district" }, { status: 404 });
  }
  const days = getOfficialRamadan2027(district, adjust);
  const slug = district.name.toLowerCase().replace(/\s+/g, "-");

  const events = days
    .flatMap((day) => {
      const sehriStart = toIcsUtc(day.gregorianDate, day.sehri);
      const sehriEnd = addMinutesUtc(day.gregorianDate, day.sehri, 10);
      const iftarStart = toIcsUtc(day.gregorianDate, day.iftar);
      const iftarEnd = addMinutesUtc(day.gregorianDate, day.iftar, 15);

      return [
        `BEGIN:VEVENT
UID:2027-ramadan-${day.hijriDay}-sehri-${slug}@rramadhan
DTSTAMP:20261218T000000Z
DTSTART:${sehriStart}
DTEND:${sehriEnd}
SUMMARY:Sehri Ends (${district.name}) - ${formatTo12Hour(day.sehri, "en")}
DESCRIPTION:Ramadan Day ${day.hijriDay} Sehri ends at ${formatTo12Hour(day.sehri, "en")} (${district.name} - Islamic Foundation 2027).
BEGIN:VALARM
TRIGGER:-PT10M
ACTION:DISPLAY
DESCRIPTION:Sehri ends in 10 minutes (${district.name})
END:VALARM
END:VEVENT`,
        `BEGIN:VEVENT
UID:2027-ramadan-${day.hijriDay}-iftar-${slug}@rramadhan
DTSTAMP:20261218T000000Z
DTSTART:${iftarStart}
DTEND:${iftarEnd}
SUMMARY:Iftar Time (${district.name}) - ${formatTo12Hour(day.iftar, "en")}
DESCRIPTION:Ramadan Day ${day.hijriDay} Iftar at ${formatTo12Hour(day.iftar, "en")} (${district.name} - Islamic Foundation 2027).
BEGIN:VALARM
TRIGGER:-PT10M
ACTION:DISPLAY
DESCRIPTION:Iftar in 10 minutes (${district.name})
END:VALARM
END:VEVENT`
      ];
    })
    .join("\n");

  const icsBody = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//R-Ramadhan//Ramadan 2027 Timetable//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:R-Ramadhan 2027 (${district.name})
X-WR-TIMEZONE:Asia/Dhaka
${events}
END:VCALENDAR`;

  return new NextResponse(icsBody, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="r-ramadhan-2027-${slug}.ics"`,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400"
    }
  });
}
