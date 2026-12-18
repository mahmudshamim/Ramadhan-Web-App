import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/iftar",
    name: "R-Ramadhan Iftar Hub",
    short_name: "Iftar Hub",
    description: "Find & share nearby free Iftar spots with live availability.",
    start_url: "/iftar",
    scope: "/iftar",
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
