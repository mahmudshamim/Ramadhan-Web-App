import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { BANGLADESH_64_DISTRICTS, findDistrictByName } from "../../../../lib/cities";
import { getOfficialRamadan2027 } from "../../../../lib/ramadan2027";
import { formatTo12Hour } from "../../../../lib/prayerTime";

export const dynamic = "force-dynamic";

function resolveDistrict(zilaSlug: string) {
  const decoded = decodeURIComponent(zilaSlug).replace(/-/g, " ").trim().toLowerCase();
  return (
    findDistrictByName(decoded) ??
    BANGLADESH_64_DISTRICTS.find(
      (d) =>
        d.name.toLowerCase().replace(/[^a-z0-9]/g, "") ===
        decoded.replace(/[^a-z0-9]/g, "")
    ) ??
    BANGLADESH_64_DISTRICTS[0]
  );
}

function getLogoDataUri(): string | null {
  try {
    const logoPath = path.join(process.cwd(), "public/assets/ramadhan-logo-v2.png");
    const buf = fs.readFileSync(logoPath);
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

const MONTH_SHORT: Record<string, string> = {
  "02": "Feb",
  "03": "Mar"
};

function formatShortDate(ddmmyyyy: string): string {
  const [dd, mm] = ddmmyyyy.split("-");
  return `${dd} ${MONTH_SHORT[mm] ?? mm}`;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ zila: string }> }
) {
  const { zila } = await context.params;
  const { searchParams } = new URL(req.url);
  const adjustRaw = Number(searchParams.get("adjust") ?? "0");
  const adjust: -1 | 0 | 1 = adjustRaw === -1 ? -1 : adjustRaw === 1 ? 1 : 0;

  const district = resolveDistrict(zila);
  const days = getOfficialRamadan2027(district, adjust);
  const ashras = [
    { title: "RAHMAH • 10 DAYS", accent: "#FCD34D", rows: days.slice(0, 10) },
    { title: "MAGHFIRAH • 10 DAYS", accent: "#66C3B1", rows: days.slice(10, 20) },
    { title: "NAJAT • 10 DAYS", accent: "#FCD34D", rows: days.slice(20, 30) }
  ];
  const logoUri = getLogoDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          background: "linear-gradient(170deg, #061816 0%, #0A2722 50%, #041210 100%)",
          color: "#F8FAFC",
          padding: "24px",
          fontFamily: "sans-serif"
        }}
      >
        {/* Subtle Center Logo Watermark */}
        {logoUri && (
          <img
            src={logoUri}
            alt=""
            style={{
              position: "absolute",
              top: "660px",
              left: "270px",
              width: "540px",
              height: "540px",
              opacity: 0.055,
              borderRadius: "999px",
              objectFit: "cover"
            }}
          />
        )}

        {/* Outer Portal Gold Arch Frame */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            borderRadius: "38px",
            border: "2px solid rgba(252, 211, 77, 0.45)",
            backgroundColor: "rgba(7, 27, 27, 0.72)",
            padding: "22px 26px 0px 26px",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden"
          }}
        >
          {/* Left Hanging Lantern SVG */}
          <svg
            width="80"
            height="190"
            viewBox="0 0 90 220"
            style={{ position: "absolute", top: "0px", left: "30px" }}
          >
            <line x1="45" y1="0" x2="45" y2="85" stroke="#D4A94E" strokeWidth="2.5" />
            <circle cx="45" cy="90" r="5" fill="#FCD34D" />
            <path d="M27 108 L63 108 L57 94 L33 94 Z" fill="#D4A94E" />
            <rect x="25" y="108" width="40" height="54" rx="8" fill="rgba(252,211,77,0.22)" stroke="#FCD34D" strokeWidth="2.5" />
            <path d="M25 162 L65 162 L45 182 Z" fill="#D4A94E" />
            <circle cx="45" cy="135" r="9" fill="#FDE68A" opacity="0.85" />
          </svg>

          {/* Right Hanging Lantern SVG */}
          <svg
            width="80"
            height="210"
            viewBox="0 0 90 240"
            style={{ position: "absolute", top: "0px", right: "30px" }}
          >
            <line x1="45" y1="0" x2="45" y2="105" stroke="#D4A94E" strokeWidth="2.5" />
            <circle cx="45" cy="110" r="5" fill="#FCD34D" />
            <path d="M27 128 L63 128 L57 114 L33 114 Z" fill="#D4A94E" />
            <rect x="25" y="128" width="40" height="54" rx="8" fill="rgba(252,211,77,0.22)" stroke="#FCD34D" strokeWidth="2.5" />
            <path d="M25 182 L65 182 L45 202 Z" fill="#D4A94E" />
            <circle cx="45" cy="155" r="9" fill="#FDE68A" opacity="0.85" />
          </svg>

          {/* Top Header with Crescent + Brand + District */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {logoUri && (
                <img
                  src={logoUri}
                  alt="R-Ramadhan"
                  style={{
                    width: "52px",
                    height: "52px",
                    borderRadius: "999px",
                    border: "2px solid rgba(252, 211, 77, 0.7)",
                    objectFit: "cover"
                  }}
                />
              )}
              <span style={{ fontSize: "30px", fontWeight: 800, color: "#FCD34D", letterSpacing: "2px" }}>
                RAMADAN KAREEM 2027
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginTop: "10px",
                padding: "7px 26px",
                borderRadius: "999px",
                border: "1px solid rgba(252, 211, 77, 0.4)",
                backgroundColor: "rgba(252, 211, 77, 0.12)",
                fontSize: "24px",
                fontWeight: 800,
                color: "#FFFFFF"
              }}
            >
              {district.name} District • Islamic Foundation 1448H
            </div>
          </div>

          {/* 3 Ashra Sections (10 Days Each, Website Card Style) */}
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "16px", flex: 1 }}>
            {ashras.map((ashra) => (
              <div
                key={ashra.title}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  borderRadius: "22px",
                  border: "1.5px solid rgba(252, 211, 77, 0.32)",
                  backgroundColor: "rgba(5, 21, 18, 0.85)",
                  padding: "12px 16px"
                }}
              >
                {/* Ashra Title Pill */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingBottom: "8px",
                    marginBottom: "6px",
                    borderBottom: "1px solid rgba(252, 211, 77, 0.22)"
                  }}
                >
                  <span style={{ fontSize: "15px", fontWeight: 800, letterSpacing: "3px", color: ashra.accent }}>
                    {ashra.title}
                  </span>
                  <div style={{ display: "flex", gap: "26px", fontSize: "13px", fontWeight: 700, color: "#94A3B8" }}>
                    <span style={{ width: "86px" }}>SEHRI</span>
                    <span style={{ width: "86px" }}>FAJR</span>
                    <span style={{ width: "86px", textAlign: "right" }}>IFTAR</span>
                  </div>
                </div>

                {/* 10 Days Rows */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    flex: 1
                  }}
                >
                  {ashra.rows.map((row) => (
                    <div
                      key={row.hijriDay}
                      style={{
                        display: "flex",
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "5px 10px",
                        borderRadius: "10px",
                        backgroundColor:
                          row.hijriDay % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
                        fontSize: "16px"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                        <span
                          style={{
                            width: "36px",
                            fontWeight: 800,
                            fontSize: "18px",
                            color: "#FCD34D"
                          }}
                        >
                          {String(row.hijriDay).padStart(2, "0")}
                        </span>
                        <span style={{ width: "92px", fontWeight: 700, color: "#FFFFFF" }}>
                          {formatShortDate(row.gregorianDate)}
                        </span>
                        <span style={{ width: "110px", fontSize: "14px", color: "#94A3B8" }}>
                          {row.weekday.slice(0, 3).toUpperCase()}
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "26px" }}>
                        <span style={{ width: "86px", fontWeight: 700, color: "#FFFFFF" }}>
                          {formatTo12Hour(row.sehri, "en")}
                        </span>
                        <span style={{ width: "86px", fontWeight: 600, color: "#CBD5E1" }}>
                          {formatTo12Hour(row.fajr, "en")}
                        </span>
                        <span
                          style={{
                            width: "86px",
                            textAlign: "right",
                            fontWeight: 800,
                            color: "#66C3B1"
                          }}
                        >
                          {formatTo12Hour(row.iftar, "en")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Golden Mosque Silhouette + Branding */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginTop: "10px"
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
                padding: "0 8px",
                marginBottom: "4px",
                fontSize: "15px",
                color: "#94A3B8"
              }}
            >
              <span>* 1st Ramadan subject to moon sighting</span>
              <span style={{ color: "#FCD34D", fontWeight: 800 }}>
                R-Ramadhan Companion
              </span>
            </div>

            <svg width="960" height="84" viewBox="0 0 960 120">
              <path
                d="M0 120 L0 95 L90 95 L90 70 Q115 45 140 70 L140 95 L220 95 L220 55 L230 20 L240 55 L240 95 L320 95 L320 75 Q370 30 420 75 L420 95 L440 95 L440 55 Q480 8 520 55 L520 95 L540 95 L540 75 Q590 30 640 75 L640 95 L720 95 L720 55 L730 20 L740 55 L740 95 L820 95 L820 70 Q845 45 870 70 L870 95 L960 95 L960 120 Z"
                fill="rgba(212, 169, 78, 0.85)"
              />
            </svg>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      // Timetable is fixed for the season; let the CDN keep the rendered PNG
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800"
      }
    }
  );
}
