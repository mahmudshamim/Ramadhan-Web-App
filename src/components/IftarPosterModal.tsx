"use client";

import { useEffect, useRef, useState } from "react";
import { FiDownload, FiImage, FiShare2, FiX } from "react-icons/fi";

export type PosterPlace = {
  id: string | number;
  name: string;
  type: string;
  address?: string;
  eventDate?: string;
  distributionTime?: string;
  iftarMenu?: string;
  iftarNote?: string;
  contactPhone?: string;
  availabilityStatus?: "available" | "limited" | "almost_finished" | "completed";
  availableFor?: "everyone" | "students" | "travelers";
  volunteerNeeded?: boolean;
};

type IftarPosterModalProps = {
  place: PosterPlace | null;
  lang: "en" | "bn";
  onClose: () => void;
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawLantern(ctx: CanvasRenderingContext2D, cx: number, topY: number, chainLen: number, scale = 1) {
  ctx.save();
  // Chain
  ctx.strokeStyle = "rgba(227, 193, 122, 0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, topY + chainLen);
  ctx.stroke();

  const ly = topY + chainLen;
  // Warm glow
  const glow = ctx.createRadialGradient(cx, ly + 36 * scale, 4, cx, ly + 36 * scale, 56 * scale);
  glow.addColorStop(0, "rgba(252, 211, 77, 0.42)");
  glow.addColorStop(1, "rgba(252, 211, 77, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, ly + 36 * scale, 56 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Lantern dome
  ctx.fillStyle = "#E3C17A";
  ctx.beginPath();
  ctx.moveTo(cx - 14 * scale, ly + 16 * scale);
  ctx.quadraticCurveTo(cx, ly, cx + 14 * scale, ly + 16 * scale);
  ctx.closePath();
  ctx.fill();

  // Lantern body
  ctx.fillStyle = "rgba(252, 211, 77, 0.25)";
  ctx.strokeStyle = "#FCD34D";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, cx - 15 * scale, ly + 16 * scale, 30 * scale, 36 * scale, 6 * scale);
  ctx.fill();
  ctx.stroke();

  // Inner flame
  ctx.fillStyle = "#FEF08A";
  ctx.beginPath();
  ctx.arc(cx, ly + 34 * scale, 6 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Bottom tip
  ctx.fillStyle = "#E3C17A";
  ctx.beginPath();
  ctx.moveTo(cx - 10 * scale, ly + 52 * scale);
  ctx.lineTo(cx + 10 * scale, ly + 52 * scale);
  ctx.lineTo(cx, ly + 62 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export default function IftarPosterModal({ place, lang, onClose }: IftarPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!place || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Rich Deep Emerald-Charcoal Background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#051917");
    bgGrad.addColorStop(0.5, "#0B2924");
    bgGrad.addColorStop(1, "#041312");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle Islamic Geometric Grid Pattern
    ctx.save();
    ctx.strokeStyle = "rgba(227, 193, 122, 0.055)";
    ctx.lineWidth = 1.5;
    const step = 90;
    for (let x = 0; x <= W; x += step) {
      for (let y = 0; y <= H; y += step) {
        ctx.strokeRect(x + 15, y + 15, 60, 60);
        ctx.save();
        ctx.translate(x + 45, y + 45);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-24, -24, 48, 48);
        ctx.restore();
      }
    }
    ctx.restore();

    // 3. Soft Golden Radial Center Glow
    const centerGlow = ctx.createRadialGradient(W / 2, 420, 40, W / 2, 420, 480);
    centerGlow.addColorStop(0, "rgba(227, 193, 122, 0.14)");
    centerGlow.addColorStop(1, "rgba(227, 193, 122, 0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, H);

    // 4. Ornate Outer & Inner Golden Arch Borders
    ctx.strokeStyle = "rgba(227, 193, 122, 0.45)";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 44);
    ctx.stroke();

    ctx.strokeStyle = "rgba(252, 211, 77, 0.75)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 54, 54, W - 108, H - 108, 36);
    ctx.stroke();

    // Corner rosette accents
    const corners: [number, number][] = [
      [78, 78],
      [W - 78, 78],
      [78, H - 78],
      [W - 78, H - 78]
    ];
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.strokeStyle = "rgba(252, 211, 77, 0.45)";
      ctx.lineWidth = 2;
      for (let a = 0; a < 4; a++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((a * Math.PI) / 4);
        ctx.strokeRect(-16, -16, 32, 32);
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Hanging Lanterns on Left & Right
    drawLantern(ctx, 130, 54, 90, 1.0);
    drawLantern(ctx, 210, 54, 155, 0.85);
    drawLantern(ctx, W - 130, 54, 90, 1.0);
    drawLantern(ctx, W - 210, 54, 155, 0.85);

    // 6. Crescent Moon Emblem at Top Center
    ctx.save();
    ctx.fillStyle = "#FCD34D";
    ctx.beginPath();
    ctx.arc(W / 2, 165, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#08201D";
    ctx.beginPath();
    ctx.arc(W / 2 + 16, 156, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7. Brand Header
    ctx.textAlign = "center";
    ctx.fillStyle = "#E3C17A";
    ctx.font = "700 24px sans-serif";
    ctx.fillText("IFTAR NEAR ME  •  SHARE. FIND. HELP.", W / 2, 255);

    // 8. Category & Status Pill
    const categoryText =
      place.type === "free_sehri"
        ? lang === "bn"
          ? "ফ্রি সেহরি আয়োজন"
          : "FREE SEHRI INITIATIVE"
        : place.type === "charity_event"
          ? lang === "bn"
            ? "রমজান কমিউনিটি আয়োজন"
            : "RAMADAN COMMUNITY EVENT"
          : lang === "bn"
            ? "ফ্রি ইফতার আয়োজন"
            : "FREE IFTAR INITIATIVE";

    const st =
      place.availabilityStatus === "almost_finished"
        ? "limited"
        : (place.availabilityStatus ?? "available");
    const statusText =
      st === "available"
        ? lang === "bn"
          ? "● Available • ইফতার পাওয়া যাচ্ছে"
          : "● AVAILABLE NOW"
        : st === "limited"
          ? lang === "bn"
            ? "● Limited • খাবার সীমিত"
            : "● LIMITED STOCK"
          : lang === "bn"
            ? "● Completed • বিতরণ শেষ"
            : "● COMPLETED";

    // Category Pill
    ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
    ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, W / 2 - 190, 285, 380, 48, 24);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#A7F3D0";
    ctx.font = "700 22px sans-serif";
    ctx.fillText(categoryText, W / 2, 317);

    // 9. Main Place / Organizer Name
    ctx.fillStyle = "#FDE68A";
    ctx.font = "700 54px Georgia, serif";
    const nameLines = wrapText(ctx, place.name, W - 200).slice(0, 3);
    let yCursor = 415;
    for (const line of nameLines) {
      ctx.fillText(line, W / 2, yCursor);
      yCursor += 68;
    }

    // Status Pill
    yCursor += 10;
    const statusColor =
      st === "available" ? "#10B981" : st === "limited" ? "#F59E0B" : "#64748B";
    ctx.fillStyle = statusColor;
    drawRoundedRect(ctx, W / 2 - 210, yCursor, 420, 48, 24);
    ctx.fill();
    ctx.fillStyle = st === "completed" ? "#FFFFFF" : "#051917";
    ctx.font = "800 22px sans-serif";
    ctx.fillText(statusText, W / 2, yCursor + 31);
    yCursor += 92;

    // 10. Info Card Box
    const boxX = 110;
    const boxW = W - 220;
    const boxH = 430;
    ctx.fillStyle = "rgba(7, 27, 27, 0.78)";
    ctx.strokeStyle = "rgba(227, 193, 122, 0.35)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, boxX, yCursor, boxW, boxH, 28);
    ctx.fill();
    ctx.stroke();

    let innerY = yCursor + 62;
    ctx.textAlign = "left";
    const leftX = boxX + 44;

    if (place.address) {
      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 18px sans-serif";
      ctx.fillText(lang === "bn" ? "স্থান / এলাকা" : "LOCATION", leftX, innerY);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 28px sans-serif";
      const addrLines = wrapText(ctx, `📍 ${place.address}`, boxW - 88).slice(0, 2);
      innerY += 36;
      for (const al of addrLines) {
        ctx.fillText(al, leftX, innerY);
        innerY += 36;
      }
      innerY += 18;
    }

    const timeRow = [
      place.eventDate ? `📅 ${place.eventDate}` : lang === "bn" ? "📅 প্রতিদিন" : "📅 Daily",
      place.distributionTime ? `⏰ ${place.distributionTime}` : null
    ]
      .filter(Boolean)
      .join("   •   ");

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 18px sans-serif";
    ctx.fillText(lang === "bn" ? "তারিখ ও সময়" : "DATE & TIME", leftX, innerY);
    innerY += 36;
    ctx.fillStyle = "#FDE68A";
    ctx.font = "700 27px sans-serif";
    ctx.fillText(timeRow, leftX, innerY);
    innerY += 54;

    if (place.iftarMenu) {
      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 18px sans-serif";
      ctx.fillText(lang === "bn" ? "ইফতার মেনু" : "MENU", leftX, innerY);
      innerY += 36;
      ctx.fillStyle = "#A7F3D0";
      ctx.font = "700 26px sans-serif";
      const menuLines = wrapText(ctx, `🍽 ${place.iftarMenu}`, boxW - 88).slice(0, 2);
      for (const ml of menuLines) {
        ctx.fillText(ml, leftX, innerY);
        innerY += 34;
      }
      innerY += 12;
    }

    if (place.contactPhone) {
      ctx.fillStyle = "#66C3B1";
      ctx.font = "700 24px sans-serif";
      ctx.fillText(`📞 ${place.contactPhone}`, leftX, Math.min(innerY + 14, yCursor + boxH - 28));
    }

    // 11. Footer
    ctx.textAlign = "center";
    ctx.fillStyle = "#E3C17A";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(
      lang === "bn"
        ? "সবার সাথে শেয়ার করুন • কোনো রোজাদার যেন ইফতার থেকে বঞ্চিত না হয়"
        : "Share with everyone so no fasting person misses Iftar",
      W / 2,
      H - 150
    );

    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("R-Ramadhan • Iftar Near Me", W / 2, H - 102);

    setPosterUrl(canvas.toDataURL("image/png"));
  }, [place, lang]);

  if (!place) return null;

  const handleDownload = () => {
    if (!posterUrl) return;
    const link = document.createElement("a");
    const slug = place.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    link.download = `iftar-poster-${slug || "ramadhan"}.png`;
    link.href = posterUrl;
    link.click();
  };

  const handleSharePoster = async () => {
    if (!posterUrl) return;
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File([blob], "iftar-near-me-poster.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: place.name,
          text: `${place.name} — Iftar Near Me (R-Ramadhan)`,
          files: [file]
        });
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownload();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div
        style={{ maxWidth: "460px", backgroundColor: "#071B1B" }}
        className="relative flex max-h-[92dvh] w-full flex-col gap-4 overflow-y-auto rounded-3xl border border-brand-gold/40 bg-[#071B1B] p-5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FiImage className="h-4 w-4 text-brand-gold" />
            <h3 className="font-display text-lg font-bold text-white">
              {lang === "bn" ? "Auto Share Poster" : "Auto Share Poster"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close poster"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:text-white"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        {posterUrl && (
          <div className="overflow-hidden rounded-2xl border border-brand-gold/30 bg-black/40">
            <img src={posterUrl} alt={`${place.name} Poster`} className="h-auto w-full object-contain" />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="btn-gold inline-flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-wider"
          >
            <FiDownload className="h-4 w-4" />
            <span>{lang === "bn" ? "ডাউনলোড" : "Download"}</span>
          </button>
          <button
            type="button"
            onClick={handleSharePoster}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 py-3 text-xs font-bold uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-500 hover:text-brand-deep"
          >
            <FiShare2 className="h-4 w-4" />
            <span>{lang === "bn" ? "শেয়ার করুন" : "Share Poster"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
