import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Al-Quran",
  manifest: "/quran/manifest.webmanifest"
};

export default function QuranLayout({ children }: { children: ReactNode }) {
  return children;
}
