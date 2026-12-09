import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { fetchPrayerTimes, shiftTime } from "../../../../lib/prayerTime";
import { sendWebPush } from "../../../../lib/webPushServer";

type SubscriberRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lat: number;
  lon: number;
  school: 0 | 1;
  prayer_adjust_min: number;
  reminder_offset_min: number;
  lang: "en" | "bn";
};

function getMinutesSinceMidnight(time24: string): number | null {
  const [h, m] = time24.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({
      ok: true,
      sent: 0,
      note: "SUPABASE_SERVICE_ROLE_KEY not configured; skipped batch dispatch."
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: subscribers, error } = await admin
    .from("push_subscriptions")
    .select("*");

  if (error || !subscribers) {
    return NextResponse.json({ error: "Failed to query subscriptions" }, { status: 500 });
  }

  const now = new Date();
  const bdNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  const currentMinutes = bdNow.getHours() * 60 + bdNow.getMinutes();

  let sentCount = 0;

  for (const row of subscribers as SubscriberRow[]) {
    try {
      const prayerResp = await fetchPrayerTimes(
        row.lat,
        row.lon,
        bdNow,
        row.school === 0 ? 0 : 1
      );
      const adjustedMaghrib = shiftTime(
        prayerResp.timings.Maghrib,
        row.prayer_adjust_min ?? 0
      );
      const maghribMin = getMinutesSinceMidnight(adjustedMaghrib);
      if (maghribMin === null) continue;

      const targetReminderMin = maghribMin - (row.reminder_offset_min ?? 10);
      if (Math.abs(currentMinutes - targetReminderMin) <= 2) {
        const isBn = row.lang === "bn";
        await sendWebPush(
          {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth }
          },
          {
            title: isBn ? "ইফতারের সময় হয়ে এসেছে!" : "Iftar Time Approaching!",
            body: isBn
              ? `${row.reminder_offset_min} মিনিটের মধ্যে ইফতার (${adjustedMaghrib})`
              : `Iftar in ${row.reminder_offset_min} minutes (${adjustedMaghrib})`,
            url: "/",
            tag: "iftar-reminder"
          }
        );
        sentCount += 1;
      }
    } catch {
      // Remove expired/gone subscriptions (410/404) in future cleanup if needed
    }
  }

  return NextResponse.json({ ok: true, checked: subscribers.length, sent: sentCount });
}
