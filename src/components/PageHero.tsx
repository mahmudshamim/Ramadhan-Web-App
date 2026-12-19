"use client";

import type { ReactNode } from "react";

type PageHeroProps = {
  badge?: string;
  badgeIcon?: ReactNode;
  arabic?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  extra?: ReactNode;
  className?: string;
};

/**
 * Shared 3D emerald-gold glass hero card used across feature pages
 * for a cohesive mobile & desktop experience.
 */
export default function PageHero({
  badge,
  badgeIcon,
  arabic,
  title,
  subtitle,
  actions,
  extra,
  className = ""
}: PageHeroProps) {
  return (
    <section
      className={`relative w-full overflow-hidden rounded-[2rem] border border-brand-gold/30 bg-gradient-to-br from-[#0d2e2b]/90 via-brand-deep/95 to-[#041413] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.14)] backdrop-blur-xl sm:rounded-[2.5rem] sm:p-10 lg:p-12 ${className}`}
    >
      <div className="hero-moon opacity-20 lg:opacity-30" />
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-gold/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/4 h-60 w-60 rounded-full bg-brand-teal/12 blur-3xl" />

      <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="min-w-0 flex-1">
          {badge && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/35 bg-brand-gold/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-gold">
              {badgeIcon}
              <span>{badge}</span>
            </span>
          )}
          {arabic && (
            <p className="font-arabic mt-4 text-2xl text-brand-sand/90 sm:text-3xl">
              {arabic}
            </p>
          )}
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {subtitle}
            </p>
          )}
          {extra && <div className="mt-4">{extra}</div>}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-3 md:shrink-0">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
