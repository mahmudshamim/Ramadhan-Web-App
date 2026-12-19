"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import {
  FiX,
  FiChevronDown,
  FiHome,
  FiActivity,
  FiCalendar,
  FiBookOpen,
  FiGrid,
  FiHeart,
  FiStar,
  FiSun,
  FiCompass,
  FiDollarSign,
  FiGift,
  FiHelpCircle,
  FiMapPin,
  FiSettings,
  FiSmartphone
} from "react-icons/fi";
import type { IconType } from "react-icons";
import { useLang } from "../lib/i18n";

type NavItem = {
  key: string;
  href?: string;
  children?: NavItem[];
};

const navItems: NavItem[] = [
  { key: "dashboard", href: "/dashboard" },
  {
    key: "menu_ibadah",
    children: [
      { key: "calendar", href: "/calendar" },
      { key: "journey", href: "/journey" },
      { key: "quran", href: "/quran" },
      { key: "duas", href: "/duas" },
      { key: "names", href: "/names" },
      { key: "tasbih", href: "/tasbih" },
      { key: "qibla", href: "/qibla" },
    ]
  },
  {
    key: "menu_lifestyle",
    children: [
      { key: "health", href: "/health" },
      { key: "zakat", href: "/zakat" },
      { key: "quiz", href: "/quiz" },
      { key: "nearby", href: "/nearby" },
    ]
  },
  { key: "iftarHub", href: "/iftar" },
  { key: "widget", href: "/widget" },
  { key: "settings", href: "/settings" }
];

const mobilePrimaryItems = [
  { key: "home", href: "/", icon: FiHome },
  { key: "dashboard", href: "/dashboard", icon: FiActivity },
  { key: "calendar", href: "/calendar", icon: FiCalendar },
  { key: "quran", href: "/quran", icon: FiBookOpen }
];

const mobilePrimaryPaths = new Set(mobilePrimaryItems.map((item) => item.href));
const mobileMoreItems = navItems
  .flatMap((item) => item.children ?? [item])
  .filter((item) => item.href && !mobilePrimaryPaths.has(item.href));
const mobileMoreIcons: Record<string, IconType> = {
  journey: FiCalendar,
  duas: FiHeart,
  names: FiStar,
  tasbih: FiSun,
  qibla: FiCompass,
  health: FiActivity,
  zakat: FiDollarSign,
  quiz: FiHelpCircle,
  nearby: FiMapPin,
  iftarHub: FiGift,
  widget: FiSmartphone,
  settings: FiSettings
};

export default function NavBar() {
  const { t, lang, setLang } = useLang();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const dropdownTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMenuOpen(false);
    setActiveDropdown(null);
  }, [pathname]);

  const handleMouseEnter = (key: string) => {
    if (dropdownTimeoutRef.current) {
      clearTimeout(dropdownTimeoutRef.current);
    }
    setActiveDropdown(key);
  };

  const handleMouseLeave = () => {
    dropdownTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
    }, 150);
  };

  const isMoreActive = mobileMoreItems.some((item) => item.href === pathname);

  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/nearby/admin") ||
    pathname?.startsWith("/embed")
  ) {
    return null;
  }

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-brand-gold/15 bg-gradient-to-b from-[#0b2624]/85 to-[#061817]/90 shadow-[0_10px_30px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2 whitespace-nowrap transition hover:opacity-85 sm:gap-3">
            <div className="flex h-8 w-8 items-center justify-center sm:h-10 sm:w-10">
              <Image
                src="/assets/ramadhan-logo-v2.png"
                alt=""
                width={192}
                height={192}
                priority
                className="h-full w-full object-contain drop-shadow-[0_2px_8px_rgba(252,211,77,0.28)]"
              />
            </div>
            <span className="whitespace-nowrap font-display text-base text-brand-sand sm:text-xl">R-Ramadhan</span>
          </Link>

          {/* Desktop Links */}
          <div className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              if (item.children) {
                const isDropdownActive = activeDropdown === item.key;
                const hasActiveChild = item.children.some((child) => child.href === pathname);

                return (
                  <div
                    key={item.key}
                    className="group relative"
                    onMouseEnter={() => handleMouseEnter(item.key)}
                    onMouseLeave={handleMouseLeave}
                  >
                    <button
                      type="button"
                      className={`flex items-center gap-1 rounded-full px-4 py-2 text-sm transition-all ${
                        hasActiveChild || isDropdownActive
                          ? "bg-brand-gold/10 font-medium text-brand-gold shadow-[inset_0_1px_0_rgba(252,211,77,0.25)]"
                          : "text-slate-300 hover:bg-white/10 hover:text-brand-sand hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      }`}
                    >
                      {t(`nav.${item.key}`)}
                      <FiChevronDown className={`transition-transform duration-200 ${isDropdownActive ? "rotate-180" : ""}`} />
                    </button>

                    {/* Dropdown Menu */}
                    <div
                      className={`absolute left-0 top-full mt-2.5 w-48 origin-top-left rounded-2xl border border-brand-gold/20 bg-gradient-to-b from-[#0b2725]/95 to-[#051413]/98 p-2 shadow-[0_18px_40px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl transition-all duration-200 ${
                        isDropdownActive
                          ? "visible translate-y-0 scale-100 opacity-100"
                          : "invisible -translate-y-2 scale-95 opacity-0"
                      }`}
                    >
                      {item.children.map((child) => {
                        const isActive = pathname === child.href;
                        return (
                          <Link
                            key={child.key}
                            href={child.href!}
                            className={`block rounded-xl px-4 py-2 text-sm transition-colors ${
                              isActive
                                ? "bg-brand-gold/20 font-medium text-brand-gold"
                                : "text-slate-300 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            {t(`nav.${child.key}`)}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.key}
                  href={item.href!}
                  className={`rounded-full px-4 py-2 text-sm transition-all ${
                    isActive
                      ? "bg-gradient-to-b from-[#FDE68A] to-brand-gold font-semibold text-brand-deep shadow-[0_4px_14px_rgba(252,211,77,0.3),inset_0_1px_0_rgba(255,255,255,0.65)]"
                      : "text-slate-300 hover:bg-white/10 hover:text-brand-sand hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  }`}
                >
                  {t(`nav.${item.key}`)}
                </Link>
              );
            })}
          </div>

          {/* Action Area */}
          <div className="flex items-center gap-4">
            {/* Language Switcher */}
            <div className="flex items-center rounded-full border border-brand-gold/20 bg-black/25 p-1 shadow-[inset_0_1px_4px_rgba(0,0,0,0.45)]">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest transition-all ${
                  lang === "en"
                    ? "bg-gradient-to-b from-[#FDE68A] to-brand-gold text-brand-deep shadow-[0_2px_8px_rgba(252,211,77,0.3),inset_0_1px_0_rgba(255,255,255,0.6)]"
                    : "text-slate-400 hover:text-brand-sand"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("bn")}
                className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest transition-all ${
                  lang === "bn"
                    ? "bg-gradient-to-b from-[#FDE68A] to-brand-gold text-brand-deep shadow-[0_2px_8px_rgba(252,211,77,0.3),inset_0_1px_0_rgba(255,255,255,0.6)]"
                    : "text-slate-400 hover:text-brand-sand"
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
        </div>
      </nav>

      {isMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label={t("nav.closeMore")}
            onClick={() => setIsMenuOpen(false)}
            className="absolute inset-0 h-full w-full bg-black/55"
          />
          <section
            id="mobile-more-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.more")}
            className="absolute inset-x-3 max-h-[70dvh] overflow-y-auto rounded-3xl border border-white/15 bg-brand-deep/85 p-5 pb-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
            style={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-brand-sand">{t("nav.more")}</h2>
              <button
                type="button"
                aria-label={t("nav.closeMore")}
                onClick={() => setIsMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {mobileMoreItems.map((item) => {
                const Icon = mobileMoreIcons[item.key] ?? FiGrid;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.key}
                    href={item.href!}
                    onClick={() => setIsMenuOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-2 text-center text-xs transition ${isActive
                      ? "border-brand-gold/40 bg-brand-gold/15 text-brand-gold"
                      : "border-white/5 bg-white/[0.03] text-slate-300 hover:bg-white/10"
                      }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{t(`nav.${item.key}`)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Floating Liquid Glass Bottom Nav (Mobile) */}
      <nav
        aria-label={t("nav.mobileLabel")}
        className="fixed bottom-3 left-3 right-3 z-[70] mx-auto grid max-w-sm grid-cols-5 items-center gap-1 rounded-full border border-white/25 bg-white/[0.09] p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-2xl backdrop-saturate-150 lg:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        {mobilePrimaryItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setIsMenuOpen(false)}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-2 text-[9px] font-semibold tracking-tight transition-all active:scale-95 ${
                isActive
                  ? "!text-brand-gold bg-white/15 ring-1 ring-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
                  : "!text-white/75 hover:bg-white/10 hover:!text-white"
              }`}
            >
              <Icon className={`h-[18px] w-[18px] transition-transform ${isActive ? "scale-110" : ""}`} />
              <span className="max-w-full truncate">
                {item.key === "dashboard" && lang === "en" ? "Stats" : t(`nav.${item.key}`)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-more-menu"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-2 text-[9px] font-semibold tracking-tight transition-all active:scale-95 ${
            isMoreActive || isMenuOpen
              ? "bg-white/15 text-brand-gold ring-1 ring-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
              : "text-white/75 hover:bg-white/10 hover:text-white"
          }`}
        >
          <FiGrid className={`h-[18px] w-[18px] transition-transform ${isMoreActive || isMenuOpen ? "scale-110" : ""}`} />
          <span className="max-w-full truncate">{t("nav.more")}</span>
        </button>
      </nav>
    </>
  );
}
