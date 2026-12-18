import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/widget",
    name: "R-Ramadhan Widgets",
    short_name: "Widgets",
    description: "6-in-1 Ramadan pocket widgets for Sehri, Iftar, Tasbih, Dua & 99 Names.",
    start_url: "/widget",
    scope: "/widget",
    display: "standalone",
    orientation: "portrait",
    background_color: "#071B1B",
    theme_color: "#071B1B",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
