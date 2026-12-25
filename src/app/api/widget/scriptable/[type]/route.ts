import { NextRequest, NextResponse } from "next/server";
import { BANGLADESH_64_DISTRICTS, findDistrictByName } from "../../../../../lib/cities";
import {
  buildScriptableCode,
  SCRIPTABLE_WIDGET_NAMES,
  SCRIPTABLE_WIDGET_TYPES,
  type ScriptableWidgetType
} from "../../../../../lib/scriptableWidgets";

export const dynamic = "force-dynamic";

/**
 * Ready-to-import Scriptable file (.scriptable) for one widget type, so iPhone users
 * open a file instead of copy-pasting code. Same script the widget page shows.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ type: string }> }
) {
  const { type: rawType } = await context.params;
  const type = SCRIPTABLE_WIDGET_TYPES.includes(rawType as ScriptableWidgetType)
    ? (rawType as ScriptableWidgetType)
    : "ramadan";

  const url = new URL(req.url);
  const district =
    findDistrictByName(url.searchParams.get("district") ?? undefined) ??
    BANGLADESH_64_DISTRICTS[0];

  const name = SCRIPTABLE_WIDGET_NAMES[type];
  const file = {
    always_run_in_app: false,
    icon: { color: "deep-green", glyph: "moon" },
    name,
    script: buildScriptableCode(type, url.origin, district),
    share_sheet_inputs: []
  };

  return new NextResponse(JSON.stringify(file, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.scriptable"`,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400"
    }
  });
}
