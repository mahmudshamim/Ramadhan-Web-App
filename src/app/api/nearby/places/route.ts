import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "../../../../lib/supabase/admin";
import { createClient } from "../../../../lib/supabase/server";

type CommunityCategory = "mosque" | "taraweeh" | "free_iftar" | "free_sehri" | "charity_event";

type SubmitBody = {
  name?: string;
  category?: CommunityCategory;
  lat?: number;
  lon?: number;
  address?: string;
  taraweehTime?: string;
  iftarNote?: string;
  eventDate?: string;
  distributionTime?: string;
  googleMapsUrl?: string;
  contactPhone?: string;
  photoUrl?: string;
  availabilityStatus?: "available" | "limited" | "almost_finished" | "completed";
  iftarMenu?: string;
  availableFor?: "everyone" | "students" | "travelers";
  volunteerNeeded?: boolean;
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET() {
  try {
    const admin = getSupabaseAdmin();
    const client = admin ?? (await createClient());

    if (!client) {
      return NextResponse.json({ places: [] });
    }

    let data: Record<string, unknown>[] | null = null;
    const primaryRes = await client
      .from("community_places")
      .select(
        "id, name, category, lat, lon, address, taraweeh_time, iftar_note, event_date, distribution_time, google_maps_url, contact_phone, photo_url, availability_status, iftar_menu, available_for, volunteer_needed, confirmations, reports, created_at"
      )
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(200);

    if (primaryRes.error) {
      const fallbackRes = await client
        .from("community_places")
        .select("id, name, category, lat, lon, address, taraweeh_time, iftar_note, confirmations, created_at")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(200);
      if (fallbackRes.error) {
        return NextResponse.json({ places: [] });
      }
      data = fallbackRes.data as Record<string, unknown>[];
    } else {
      data = primaryRes.data as Record<string, unknown>[];
    }

    const todayStr = getTodayIsoDate();
    // Auto-hide expired event_date listings (keep recurring null dates and today/future dates)
    const activeData = (data ?? []).filter((row) => {
      const evDate = typeof row.event_date === "string" ? row.event_date : null;
      return !evDate || evDate >= todayStr;
    });

    // Fetch latest community feedback comments (optional table)
    const feedbackMap: Record<string, { id: string; flag_type: string; comment: string; created_at: string }[]> = {};
    const fbRes = await client
      .from("community_place_feedback")
      .select("id, place_id, flag_type, comment, created_at")
      .not("comment", "is", null)
      .order("created_at", { ascending: false })
      .limit(300);

    if (!fbRes.error && Array.isArray(fbRes.data)) {
      for (const row of fbRes.data) {
        const pid = String(row.place_id);
        if (!feedbackMap[pid]) feedbackMap[pid] = [];
        if (feedbackMap[pid].length < 3) {
          feedbackMap[pid].push({
            id: String(row.id),
            flag_type: String(row.flag_type),
            comment: String(row.comment),
            created_at: String(row.created_at)
          });
        }
      }
    }

    const enriched = activeData.map((row) => ({
      ...row,
      reports: typeof row.reports === "number" ? row.reports : 0,
      reviews: feedbackMap[String(row.id)] ?? []
    }));

    return NextResponse.json({ places: enriched });
  } catch {
    return NextResponse.json({ places: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubmitBody;
    const name = body.name?.trim();
    const category = body.category;
    const lat = Number(body.lat);
    const lon = Number(body.lon);

    if (
      !name ||
      name.length < 2 ||
      !category ||
      !["mosque", "taraweeh", "free_iftar", "free_sehri", "charity_event"].includes(category) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    ) {
      return NextResponse.json(
        { error: "Please provide a valid name, category, and location." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return NextResponse.json(
        { error: "Server database key is not configured yet." },
        { status: 503 }
      );
    }

    // Check Auto Mode setting
    let autoApprove = false;
    const { data: settingsRow } = await admin
      .from("app_moderation_settings")
      .select("auto_approve")
      .eq("id", "default")
      .maybeSingle();

    if (settingsRow?.auto_approve === true) {
      autoApprove = true;
    }

    const serverClient = await createClient();
    let userId: string | null = null;
    if (serverClient) {
      const {
        data: { user }
      } = await serverClient.auth.getUser();
      userId = user?.id ?? null;
    }

    const basePayload = {
      name,
      category,
      lat,
      lon,
      address: body.address?.trim() || null,
      taraweeh_time: body.taraweehTime?.trim() || null,
      iftar_note: body.iftarNote?.trim() || null,
      status: autoApprove ? "approved" : "pending",
      confirmations: 1,
      submitted_by: userId
    };

    const extendedPayload = {
      ...basePayload,
      event_date: body.eventDate?.trim() || null,
      distribution_time: body.distributionTime?.trim() || null,
      google_maps_url: body.googleMapsUrl?.trim() || null,
      contact_phone: body.contactPhone?.trim() || null,
      photo_url: body.photoUrl?.trim() || null,
      availability_status:
        body.availabilityStatus &&
        ["available", "limited", "almost_finished", "completed"].includes(body.availabilityStatus)
          ? body.availabilityStatus
          : "available",
      iftar_menu: body.iftarMenu?.trim() || null,
      available_for:
        body.availableFor && ["everyone", "students", "travelers"].includes(body.availableFor)
          ? body.availableFor
          : "everyone",
      volunteer_needed: Boolean(body.volunteerNeeded)
    };

    let insertedRes = await admin
      .from("community_places")
      .insert(extendedPayload)
      .select()
      .single();

    // Graceful fallback if new columns haven't been added in Supabase yet
    if (insertedRes.error) {
      insertedRes = await admin
        .from("community_places")
        .insert(basePayload)
        .select()
        .single();
    }

    if (insertedRes.error) {
      return NextResponse.json({ error: insertedRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      autoApproved: autoApprove,
      place: insertedRes.data
    });
  } catch {
    return NextResponse.json({ error: "Failed to submit place." }, { status: 500 });
  }
}
