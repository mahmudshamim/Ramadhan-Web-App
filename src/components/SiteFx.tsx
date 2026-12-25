"use client";

import { useEffect } from "react";

/**
 * Site-wide depth layer: glass lighting on cards, 3D pointer tilt, and a slow ambient
 * glow behind the page. It tags existing DOM inside <main> instead of wrapping pages,
 * so every route gets the same treatment without per-page markup. Nothing here is
 * tied to scrolling and nothing hides content.
 *
 * Constraint that shapes the CSS in globals.css: a transformed or backdrop-filtered
 * element becomes the containing block for `position: fixed` descendants, which would
 * trap the modals pages render inline. So tilt/blur rules are guarded with
 * `:not(:has(.fixed))`.
 */

const CARD_SELECTOR =
  'section, article, [class*="rounded-2xl"], [class*="rounded-3xl"], [class*="rounded-[2rem]"]';
const SKIP_ANCESTOR =
  ".fixed, .absolute, .sticky, .leaflet-container, .will-change-transform, [data-fx-skip]";
const NO_TILT_CONTENT = "input, textarea, select, iframe, canvas, video, .leaflet-container";
const CARD_TAGS = new Set(["DIV", "SECTION", "ARTICLE", "LI", "ASIDE", "A"]);
// backdrop-filter is the one costly effect here; keep it to large panels and a fixed budget
const MAX_BLUR_PANELS = 18;
const MIN_BLUR_AREA = 60000;

type Plan = {
  el: HTMLElement;
  width: number;
  height: number;
  cls: string;
  relative: boolean;
};

export default function SiteFx() {
  useEffect(() => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const tiltEnabled = finePointer && !reduceMotion;
    const seen = new WeakSet<Element>();

    root.classList.add("fx-on");

    const scan = () => {
      const main = document.querySelector("main");
      if (!main) return;

      // Read pass (one layout), then write pass.
      const plans: Plan[] = [];
      for (const node of main.querySelectorAll(CARD_SELECTOR)) {
        if (seen.has(node) || !(node instanceof HTMLElement)) continue;
        seen.add(node);
        if (!CARD_TAGS.has(node.tagName) || node.closest(SKIP_ANCESTOR)) continue;
        const cls = node.getAttribute("class") ?? "";
        if (!/(^|\s)border(\s|-|$)/.test(cls) || !/rounded-/.test(cls)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          seen.delete(node); // hidden for now (e.g. responsive variant); retry on a later scan
          continue;
        }
        if (rect.width < 120 || rect.height < 56) continue;
        plans.push({
          el: node,
          width: rect.width,
          height: rect.height,
          cls,
          relative: tiltEnabled ? getComputedStyle(node).position === "relative" : false
        });
      }

      let blurBudget = MAX_BLUR_PANELS - document.querySelectorAll('[data-glass="blur"]').length;
      for (const p of plans) {
        const { el, cls } = p;

        // Glass depth: skip elements that carry their own glow/ring so it isn't overwritten.
        if (!/shadow-\[|(^|\s)ring-|card-3d/.test(cls)) {
          const translucent = /bg-(white|black|brand-[a-z]+)\/(\[|\d)/.test(cls);
          const nested = el.parentElement?.closest("[data-glass]");
          const blur =
            translucent && !nested && blurBudget > 0 && p.width * p.height >= MIN_BLUR_AREA;
          if (blur) blurBudget -= 1;
          el.setAttribute("data-glass", blur ? "blur" : "solid");
        }

        if (
          tiltEnabled &&
          p.width <= 640 &&
          p.height <= 560 &&
          p.height >= 80 &&
          !el.parentElement?.closest("[data-tilt]") &&
          !el.querySelector(NO_TILT_CONTENT)
        ) {
          el.setAttribute("data-tilt", "");
          if (p.relative && !/after:/.test(cls)) el.setAttribute("data-glare", "");
        }
      }
    };

    scan();

    // Pages render more cards after mount and on navigation; tag those too.
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && !(n as Element).closest(".fx-ambient")) {
            scan();
            return;
          }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // Pointer tilt, delegated so cards added later need no listeners.
    let tilted: HTMLElement | null = null;
    let moveRaf = 0;
    let lastEvent: PointerEvent | null = null;
    const clearTilt = () => {
      if (!tilted) return;
      tilted.removeAttribute("data-tilting");
      tilted = null;
    };
    const applyTilt = () => {
      moveRaf = 0;
      const e = lastEvent;
      if (!e) return;
      const target = (e.target as Element | null)?.closest?.("[data-tilt]") as HTMLElement | null;
      if (target !== tilted) clearTilt();
      if (!target || target.querySelector(".fixed")) return;
      const r = target.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const s = target.style;
      s.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
      s.setProperty("--rx", `${((0.5 - py) * 9).toFixed(2)}deg`);
      s.setProperty("--sx", `${((0.5 - px) * 22).toFixed(1)}px`);
      s.setProperty("--sy", `${((0.5 - py) * 22).toFixed(1)}px`);
      s.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      s.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      target.setAttribute("data-tilting", "");
      tilted = target;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      lastEvent = e;
      if (!moveRaf) moveRaf = requestAnimationFrame(applyTilt);
    };
    if (tiltEnabled) {
      document.addEventListener("pointermove", onPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", clearTilt);
    }

    return () => {
      root.classList.remove("fx-on");
      mo.disconnect();
      if (tiltEnabled) {
        document.removeEventListener("pointermove", onPointerMove);
        document.documentElement.removeEventListener("pointerleave", clearTilt);
      }
      cancelAnimationFrame(moveRaf);
    };
  }, []);

  return (
    <div aria-hidden className="fx-ambient">
      <span className="fx-orb fx-orb-a" />
      <span className="fx-orb fx-orb-b" />
      <span className="fx-orb fx-orb-c" />
    </div>
  );
}
