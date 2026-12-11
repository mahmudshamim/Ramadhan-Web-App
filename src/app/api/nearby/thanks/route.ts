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

    const primary = await client
      .from("community_place_feedback")
      .select("id, place_id, comment, sender_name, sender_area, ameen_count, created_at")
      .eq("flag_type", "thank_you")
      .order("created_at", { ascending: false })
      .limit(30);

    if (primary.error) {
      const fallback = await client
        .from("community_place_feedback")
        .select("id, place_id, comment, created_at")
        .eq("flag_type", "thank_you")
        .order("created_at", { ascending: false })
        .limit(30);
      if (fallback.error) {
        return NextResponse.json({ notes: [] });
      }
      return NextResponse.json({
        notes: (fallback.data ?? []).map((n) => ({ ...n, ameen_count: 0 }))
      });
    }

    return NextResponse.json({ notes: primary.data ?? [] });
  } catch {
    return NextResponse.json({ notes: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      placeId?: string;
      comment?: string;
      senderName?: string;
      senderArea?: string;
    };

    const comment = body.comment?.trim().slice(0, 240);
    if (!comment || comment.length < 2) {
      return NextResponse.json({ error: "Please write a short thank you message." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const senderName = body.senderName?.trim().slice(0, 40) || null;
    const senderArea = body.senderArea?.trim().slice(0, 40) || null;
    const placeId = body.placeId?.trim() || null;

    let res = await admin
      .from("community_place_feedback")
      .insert({
        place_id: placeId,
        flag_type: "thank_you",
        comment,
        sender_name: senderName,
        sender_area: senderArea,
        ameen_count: 0
      })
      .select("id, place_id, comment, sender_name, sender_area, ameen_count, created_at")
      .single();

    if (res.error) {
      res = await admin
        .from("community_place_feedback")
        .insert({
          place_id: placeId,
          flag_type: "thank_you",
          comment
        })
        .select("id, place_id, comment, created_at")
        .single();
    }

    if (res.error) {
      return NextResponse.json({ error: res.error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, note: res.data });
  } catch {
    return NextResponse.json({ error: "Failed to post thank you note." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Missing note id." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { data: existing, error: fetchErr } = await admin
      .from("community_place_feedback")
      .select("ameen_count")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ ok: true, ameen_count: 1 });
    }

    const nextCount = (existing.ameen_count ?? 0) + 1;
    await admin
      .from("community_place_feedback")
      .update({ ameen_count: nextCount })
      .eq("id", id);

    return NextResponse.json({ ok: true, ameen_count: nextCount });
  } catch {
    return NextResponse.json({ error: "Failed to update ameen count." }, { status: 500 });
  }
}
