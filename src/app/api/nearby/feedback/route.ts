import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";

type FeedbackBody = {
  id?: string;
  flagType?: "green" | "red";
  comment?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FeedbackBody;
    const placeId = body.id?.trim();
    const flagType = body.flagType;
    const comment = body.comment?.trim().slice(0, 240) || null;

    if (!placeId || (flagType !== "green" && flagType !== "red")) {
      return NextResponse.json({ error: "Invalid feedback payload." }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
    }

    const { data: existing, error: fetchErr } = await admin
      .from("community_places")
      .select("confirmations, reports")
      .eq("id", placeId)
      .maybeSingle();

    if (fetchErr) {
      // Fallback if 'reports' column has not been added yet
      const { data: fallbackRow } = await admin
        .from("community_places")
        .select("confirmations")
        .eq("id", placeId)
        .maybeSingle();

      if (!fallbackRow) {
        return NextResponse.json({ error: "Place not found." }, { status: 404 });
      }

      if (flagType === "green") {
        const nextConfirmations = (fallbackRow.confirmations ?? 1) + 1;
        await admin
          .from("community_places")
          .update({ confirmations: nextConfirmations })
          .eq("id", placeId);
        return NextResponse.json({
          ok: true,
          confirmations: nextConfirmations,
          reports: 0
        });
      }

      return NextResponse.json({ ok: true, confirmations: fallbackRow.confirmations ?? 1, reports: 1 });
    }

    if (!existing) {
      return NextResponse.json({ error: "Place not found." }, { status: 404 });
    }

    const nextConfirmations =
      flagType === "green" ? (existing.confirmations ?? 1) + 1 : (existing.confirmations ?? 1);
    const nextReports =
      flagType === "red" ? (existing.reports ?? 0) + 1 : (existing.reports ?? 0);

    const { error: updateErr } = await admin
      .from("community_places")
      .update({
        confirmations: nextConfirmations,
        reports: nextReports
      })
      .eq("id", placeId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    // Best-effort insert of optional review/report comment
    if (comment) {
      await admin
        .from("community_place_feedback")
        .insert({
          place_id: placeId,
          flag_type: flagType,
          comment
        })
        .then(() => {});
    }

    return NextResponse.json({
      ok: true,
      confirmations: nextConfirmations,
      reports: nextReports
    });
  } catch {
    return NextResponse.json({ error: "Failed to submit feedback." }, { status: 500 });
  }
}
