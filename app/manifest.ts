import type { MetadataRoute } from "next";

// Lets "Add to Home Screen" install Loop as a full-screen app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Loop",
    short_name: "Loop",
    description: "Do it. Log it. Loop it.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1B1B1A",
    theme_color: "#1B1B1A",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
