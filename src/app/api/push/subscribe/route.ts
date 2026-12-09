import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

type SubscribeBody = {
  subscription?: {
    endpoint?: string;
    keys?: {
      p256dh?: string;
      auth?: string;
    };
  };
  preferences?: {
    lat?: number;
    lon?: number;
    school?: number;
    prayerAdjustMin?: number;
    reminderOffsetMin?: number;
    lang?: string;
  };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubscribeBody;
    const sub = body.subscription;

    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return NextResponse.json(
        { error: "Invalid push subscription payload." },
        { status: 400 }
      );
    }

    let persisted = false;
    const supabase = await createClient();

    if (supabase) {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (user) {
        const prefs = body.preferences ?? {};
        const { error } = await supabase.from("push_subscriptions").upsert(
          {
            user_id: user.id,
            endpoint: sub.endpoint,
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
            lat: prefs.lat ?? 23.8103,
            lon: prefs.lon ?? 90.4125,
            school: prefs.school ?? 1,
            prayer_adjust_min: prefs.prayerAdjustMin ?? 0,
            reminder_offset_min: prefs.reminderOffsetMin ?? 10,
            lang: prefs.lang ?? "en",
            updated_at: new Date().toISOString()
          },
          { onConflict: "endpoint" }
        );

        if (!error) {
          persisted = true;
        }
      }
    }

    return NextResponse.json({ ok: true, persisted });
  } catch {
    return NextResponse.json(
      { error: "Failed to process push subscription." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as { endpoint?: string };
    if (!body?.endpoint) {
      return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
    }

    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (user) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", body.endpoint)
          .eq("user_id", user.id);
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to remove push subscription." },
      { status: 500 }
    );
  }
}
