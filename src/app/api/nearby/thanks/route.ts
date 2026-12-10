import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";
import { createClient } from "../../../../lib/supabase/server";

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const client = admin ?? (await createClient());
    if (!client) {
      return NextResponse.json({ notes: [] });
    }

    const { data, error } = await client
      .from("community_place_feedback")
      .select("id, place_id, comment, created_at")
      .eq("flag_type", "thank_you")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ notes: [] });
    }

    return NextResponse.json({ notes: data ?? [] });
  } catch {
    return NextResponse.json({ notes: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      placeId?: string;
      comment?: string;
    };

    const comment = body.comment?.trim().slice(0, 240);
    if (!comment || comment.length < 2) {
      return NextResponse.json({ error: "Please write a short thank you message." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { data, error } = await admin
      .from("community_place_feedback")
      .insert({
        place_id: body.placeId?.trim() || null,
        flag_type: "thank_you",
        comment
      })
      .select("id, place_id, comment, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, note: data });
  } catch {
    return NextResponse.json({ error: "Failed to post thank you note." }, { status: 500 });
  }
}
