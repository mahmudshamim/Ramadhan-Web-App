import type { MetadataRoute } from "next";

// Next only treats app/manifest.ts at the root as a metadata file, so this per-feature
// manifest is served by a plain route handler at the URL the layout links to.
const manifest: MetadataRoute.Manifest = {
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

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json" }
  });
}
