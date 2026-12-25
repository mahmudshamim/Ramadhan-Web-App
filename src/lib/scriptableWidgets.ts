export type ScriptableWidgetType =
  | "prayers"
  | "ramadan"
  | "tasbih"
  | "dua"
  | "names"
  | "iftar"
  | "journey"
  | "qibla"
  | "health"
  | "quiz"
  | "watch";

export const SCRIPTABLE_WIDGET_TYPES: ScriptableWidgetType[] = [
  "prayers",
  "ramadan",
  "tasbih",
  "dua",
  "names",
  "iftar",
  "journey",
  "qibla",
  "health",
  "quiz",
  "watch"
];

export const SCRIPTABLE_WIDGET_NAMES: Record<ScriptableWidgetType, string> = {
  prayers: "R-Ramadhan Prayers",
  ramadan: "R-Ramadhan Sehri Iftar",
  tasbih: "R-Ramadhan Tasbih",
  dua: "R-Ramadhan Dua",
  names: "R-Ramadhan 99 Names",
  iftar: "R-Ramadhan Free Iftar",
  journey: "R-Ramadhan Journey",
  qibla: "R-Ramadhan Qibla",
  health: "R-Ramadhan Hydration",
  quiz: "R-Ramadhan Quiz",
  watch: "R-Ramadhan Clock"
};

export function computeQiblaAngle(lat: number, lon: number): number {
  const makkahLat = (21.4225 * Math.PI) / 180;
  const makkahLon = (39.8262 * Math.PI) / 180;
  const phi1 = (lat * Math.PI) / 180;
  const deltaLon = makkahLon - (lon * Math.PI) / 180;
  const y = Math.sin(deltaLon) * Math.cos(makkahLat);
  const x =
    Math.cos(phi1) * Math.sin(makkahLat) -
    Math.sin(phi1) * Math.cos(makkahLat) * Math.cos(deltaLon);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
}

/** Scriptable (iOS) widget source for one widget type, with the district baked in. */
export function buildScriptableCode(
  type: ScriptableWidgetType,
  originUrl: string,
  district: { name: string; lat: number; lon: number }
): string {
  const apiUrl = `${originUrl}/api/widget/today?district=${encodeURIComponent(district.name)}`;
  const base = `const req = new Request("${apiUrl}");
const data = await req.loadJSON();
const w = new ListWidget();
w.backgroundColor = new Color("#071B1B");`;

  switch (type) {
    case "prayers":
      return `${base}
w.url = "${originUrl}/widget";
const title = w.addText("Daily Prayers • " + data.district.name);
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const r1 = w.addText("Fajr " + data.timings.fajr12 + "  •  Dhuhr " + (data.timings.dhuhr12 || "12:12 PM"));
r1.font = Font.mediumSystemFont(11);
r1.textColor = Color.white();
w.addSpacer(3);
const r2 = w.addText("Asr " + (data.timings.asr12 || "4:20 PM") + "  •  Maghrib " + data.timings.iftar12);
r2.font = Font.mediumSystemFont(11);
r2.textColor = Color.white();
w.addSpacer(3);
const r3 = w.addText("Isha " + (data.timings.isha12 || "7:22 PM"));
r3.font = Font.mediumSystemFont(11);
r3.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "tasbih":
      return `const w = new ListWidget();
w.backgroundColor = new Color("#071B1B");
w.url = "${originUrl}/tasbih";
const title = w.addText("R-Ramadhan • Pocket Tasbih");
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const ar = w.addText("سُبْحَانَ اللَّهِ • الْحَمْدُ لِلَّهِ");
ar.font = Font.boldSystemFont(15);
ar.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("اللَّهُ أَكْبَرُ (33x) — Tap to count");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "dua":
      return `${base}
w.url = "${originUrl}/duas";
const title = w.addText("R-Ramadhan • " + (data.dailyDua?.title?.en || "Daily Dua"));
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const ar = w.addText(data.dailyDua?.arabic || "");
ar.font = Font.boldSystemFont(14);
ar.textColor = Color.white();
w.addSpacer(4);
const tr = w.addText(data.dailyDua?.translation?.en || "");
tr.font = Font.systemFont(11);
tr.textColor = new Color("#CBD5E1");
Script.setWidget(w);
Script.complete();`;

    case "names":
      return `${base}
w.url = "${originUrl}/names";
const title = w.addText("Asmaul Husna • #" + (data.dailyName?.id || 1));
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const ar = w.addText((data.dailyName?.arabic || "") + " — " + (data.dailyName?.transliteration || ""));
ar.font = Font.boldSystemFont(15);
ar.textColor = Color.white();
w.addSpacer(4);
const mean = w.addText(data.dailyName?.en_meaning || "");
mean.font = Font.systemFont(11);
mean.textColor = new Color("#CBD5E1");
Script.setWidget(w);
Script.complete();`;

    case "iftar":
      return `${base}
w.url = "${originUrl}/iftar";
const title = w.addText("Free Iftar Hub • " + data.district.name);
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const main = w.addText("Iftar Today: " + data.timings.iftar12);
main.font = Font.boldSystemFont(15);
main.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("Tap to find or share Free Iftar spots nearby");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "journey":
      return `${base}
w.url = "${originUrl}/journey";
const title = w.addText("30-Day Ramadan Journey");
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const dayTxt = data.date?.ramadanDay ? "Ramadan Day " + data.date.ramadanDay + " / 30" : data.date.weekday + " • " + data.date.gregorian;
const main = w.addText(dayTxt);
main.font = Font.boldSystemFont(15);
main.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("Tap to log fasting, prayers & Quran");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "qibla":
      return `const w = new ListWidget();
w.backgroundColor = new Color("#071B1B");
w.url = "${originUrl}/qibla";
const title = w.addText("Qibla Compass • ${district.name}");
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const deg = w.addText("${computeQiblaAngle(district.lat, district.lon)}° from North");
deg.font = Font.boldSystemFont(18);
deg.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("Tap to open live Qibla compass");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "health":
      return `${base}
w.url = "${originUrl}/health";
const title = w.addText("Hydration & Sunnah Health");
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const main = w.addText("Goal: 8 Glasses (Iftar to Sehri)");
main.font = Font.boldSystemFont(13);
main.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("Iftar: " + data.timings.iftar12 + " • Sehri: " + data.timings.sehriEnd12);
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "quiz":
      return `const w = new ListWidget();
w.backgroundColor = new Color("#071B1B");
w.url = "${originUrl}/quiz";
const title = w.addText("R-Ramadhan • Daily Quiz");
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const q = w.addText("Test your Islamic & Ramadan knowledge");
q.font = Font.boldSystemFont(13);
q.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText("Tap to play today's quick quiz");
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "watch":
      return `${base}
w.url = "${originUrl}/widget";
const now = new Date();
const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const title = w.addText(now.toDateString().toUpperCase());
title.font = Font.boldSystemFont(10);
title.textColor = new Color("#FCD34D");
w.addSpacer(4);
const clk = w.addDate(midnight);
clk.applyTimerStyle();
w.refreshAfterDate = nextMidnight;
clk.font = Font.boldSystemFont(34);
clk.textColor = Color.white();
w.addSpacer(4);
const sub = w.addText(data.nextEvent.label + ": " + data.nextEvent.targetTime12);
sub.font = Font.systemFont(11);
sub.textColor = new Color("#5EEAD4");
Script.setWidget(w);
Script.complete();`;

    case "ramadan":
    default:
      return `${base}
w.url = "${originUrl}/widget";
const title = w.addText("R-Ramadhan • " + data.district.name);
title.font = Font.boldSystemFont(12);
title.textColor = new Color("#FCD34D");
w.addSpacer(6);
const next = w.addText(data.nextEvent.label + ": " + data.nextEvent.targetTime12);
next.font = Font.boldSystemFont(13);
next.textColor = Color.white();
w.addSpacer(2);
const parts = data.nextEvent.targetTime24.split(":").map(Number);
const target = new Date();
target.setHours(parts[0], parts[1], 0, 0);
if (target <= new Date()) target.setDate(target.getDate() + 1);
const timer = w.addDate(target);
timer.applyTimerStyle();
timer.font = Font.boldSystemFont(24);
timer.textColor = new Color("#FCD34D");
w.refreshAfterDate = target;
w.addSpacer(4);
const times = w.addText("Sehri: " + data.timings.sehriEnd12 + " | Iftar: " + data.timings.iftar12);
times.font = Font.systemFont(11);
times.textColor = new Color("#CBD5E1");
Script.setWidget(w);
Script.complete();`;
  }
}
