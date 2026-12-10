import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";

type StatusBody = {
  id?: string;
  availabilityStatus?: "available" | "limited" | "completed";
  photoUrl?: string;
};

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as StatusBody;
    const placeId = body.id?.trim();
    const status = body.availabilityStatus;
    const photoUrl = body.photoUrl?.trim();

    if (!placeId || (!status && !photoUrl)) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    if (status && !["available", "limited", "completed"].includes(status)) {
      return NextResponse.json({ error: "Invalid availability status." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const updatePayload: Record<string, string> = {};
    if (status) updatePayload.availability_status = status;
    if (photoUrl) updatePayload.photo_url = photoUrl;

    const { error } = await admin
      .from("community_places")
      .update(updatePayload)
      .eq("id", placeId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      availabilityStatus: status,
      photoUrl
    });
  } catch {
    return NextResponse.json({ error: "Failed to update place." }, { status: 500 });
  }
}
