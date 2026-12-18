import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/quran",
    name: "R-Ramadhan Al-Quran",
    short_name: "Al-Quran",
    description: "Read Al-Quran with Bangla & English translation and audio.",
    start_url: "/quran",
    scope: "/quran",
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
