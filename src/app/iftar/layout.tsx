import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Iftar Hub",
  manifest: "/iftar/manifest.webmanifest"
};

export default function IftarLayout({ children }: { children: ReactNode }) {
  return children;
}
