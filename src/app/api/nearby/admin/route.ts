import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";

function isAuthorized(request: Request): boolean {
  const configuredKey = process.env.ADMIN_MODERATION_KEY;
  if (!configuredKey) return false;
  const provided = request.headers.get("x-admin-key");
  return provided === configuredKey;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY not configured." }, { status: 503 });
  }

  const [{ data: places, error: placesErr }, { data: settingsRow }, { data: feedbacks }] =
    await Promise.all([
      admin.from("community_places").select("*").order("created_at", { ascending: false }),
      admin.from("app_moderation_settings").select("auto_approve").eq("id", "default").maybeSingle(),
      admin
        .from("community_place_feedback")
        .select("id, place_id, flag_type, comment, sender_name, sender_area, ameen_count, created_at")
        .order("created_at", { ascending: false })
        .limit(100)
    ]);

  if (placesErr) {
    return NextResponse.json({ error: placesErr.message }, { status: 500 });
  }

  return NextResponse.json({
    places: places ?? [],
    feedbacks: feedbacks ?? [],
    autoApprove: Boolean(settingsRow?.auto_approve)
  });
}

export async function PATCH(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY not configured." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: "pending" | "approved" | "rejected";
      autoApprove?: boolean;
    };

    if (typeof body.autoApprove === "boolean") {
      const { error } = await admin.from("app_moderation_settings").upsert({
        id: "default",
        auto_approve: body.autoApprove,
        updated_at: new Date().toISOString()
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, autoApprove: body.autoApprove });
    }

    if (body.id && body.status && ["pending", "approved", "rejected"].includes(body.status)) {
      const { error } = await admin
        .from("community_places")
        .update({ status: body.status })
        .eq("id", body.id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY not configured." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as { id?: string; feedbackId?: string };
    if (body.feedbackId) {
      const { error } = await admin
        .from("community_place_feedback")
        .delete()
        .eq("id", body.feedbackId);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    if (!body.id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }

    const { error } = await admin.from("community_places").delete().eq("id", body.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete." }, { status: 400 });
  }
}
