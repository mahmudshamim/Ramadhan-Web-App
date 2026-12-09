import { NextResponse } from "next/server";
import { sendWebPush, type PushSubscriptionInput } from "../../../../lib/webPushServer";

type TestPushBody = {
  subscription?: PushSubscriptionInput;
  lang?: "en" | "bn";
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TestPushBody;
    const sub = body.subscription;

    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return NextResponse.json(
        { error: "Valid push subscription is required." },
        { status: 400 }
      );
    }

    const isBn = body.lang === "bn";
    await sendWebPush(sub, {
      title: isBn ? "R-Ramadhan পুশ চালু হয়েছে!" : "R-Ramadhan Push Active!",
      body: isBn
        ? "ব্যাকগ্রাউন্ড ওয়েব পুশ নোটিফিকেশন সফলভাবে কাজ করছে।"
        : "Background web push notifications are working properly.",
      url: "/",
      tag: "rramadhan-test-push"
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send push notification";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
