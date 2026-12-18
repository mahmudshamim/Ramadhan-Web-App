import { NextRequest, NextResponse } from "next/server";
import { BANGLADESH_64_DISTRICTS, findDistrictByName } from "../../../../lib/cities";
import { formatTo12Hour, fetchPrayerTimes, shiftTime } from "../../../../lib/prayerTime";
import { getOfficialRamadan2027 } from "../../../../lib/ramadan2027";

export const dynamic = "force-dynamic";

function getDhakaToday() {
  const d = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  return {
    ddmmyyyy: `${dd}-${mm}-${year}`,
    dateObj: new Date(Date.UTC(year, month - 1, day))
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const districtParam = searchParams.get("district") || "Dhaka";
  const district = findDistrictByName(districtParam) ?? BANGLADESH_64_DISTRICTS[0];
  const today = getDhakaToday();

  const official = getOfficialRamadan2027(district, 0).find(
    (r) => r.gregorianDate === today.ddmmyyyy
  );

  let sehri = "05:15";
  let iftar = "17:55";
  if (official) {
    sehri = official.sehri;
    iftar = official.iftar;
  } else {
    try {
      const prayer = await fetchPrayerTimes(district.lat, district.lon, today.dateObj, 1);
      sehri = shiftTime(shiftTime(prayer.timings.Fajr, district.sehriOffsetMin), -3);
      iftar = shiftTime(prayer.timings.Maghrib, district.iftarOffsetMin);
    } catch {
      // Fallback already set
    }
  }

  const text = [
    `🌙 *R-Ramadhan Daily Reminder*`,
    `📍 *${district.bnName} (${district.name})* • ${today.ddmmyyyy}`,
    official ? `✨ রমযান: *${official.hijriDay}*` : "",
    ``,
    `🌅 সাহরীর শেষ সময়: *${formatTo12Hour(sehri, "bn")}*`,
    `🌇 ইফতারের সময়: *${formatTo12Hour(iftar, "bn")}*`
  ]
    .filter(Boolean)
    .join("\n");

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = searchParams.get("chatId") || process.env.TELEGRAM_CHAT_ID;

  if (botToken && chatId) {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown"
      })
    });
    const tgJson = await tgRes.json();
    return NextResponse.json({ sent: tgRes.ok, district: district.name, text, telegram: tgJson });
  }

  return NextResponse.json({
    sent: false,
    note: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in env to auto-send via cron.",
    district: district.name,
    previewText: text
  });
}
