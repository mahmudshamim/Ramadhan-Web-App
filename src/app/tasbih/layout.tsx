import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Digital Tasbih",
  manifest: "/tasbih/manifest.webmanifest"
};

export default function TasbihLayout({ children }: { children: ReactNode }) {
  return children;
}
