import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/tasbih",
    name: "R-Ramadhan Tasbih",
    short_name: "Tasbih",
    description: "Digital Tasbih counter with natural bead sound & targets.",
    start_url: "/tasbih",
    scope: "/tasbih",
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
