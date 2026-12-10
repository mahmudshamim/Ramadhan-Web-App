import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json({ error: "Missing place id." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { data: existing } = await admin
      .from("community_places")
      .select("confirmations")
      .eq("id", body.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: "Place not found." }, { status: 404 });
    }

    const nextCount = (existing.confirmations ?? 1) + 1;
    const { error } = await admin
      .from("community_places")
      .update({ confirmations: nextCount })
      .eq("id", body.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, confirmations: nextCount });
  } catch {
    return NextResponse.json({ error: "Failed to confirm place." }, { status: 500 });
  }
}
