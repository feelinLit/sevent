import type { MetadataRoute } from "next";

/**
 * Installable PWA so Sevent shows up in the Android share sheet next to WhatsApp:
 * TikTok / Instagram / YouTube → Share → Sevent opens "/?text=<link>" and starts reading the video.
 * iOS Safari has no Web Share Target support; there, Lukas pastes the link (or uses a Shortcut).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sevent",
    short_name: "Sevent",
    description: "Sevent by SIXT. Say where and when, get three rentals built for that trip, and the key lands on your phone.",
    start_url: "/",
    display: "standalone",
    background_color: "#17150F",
    theme_color: "#17150F",
    icons: [
      { src: "/brand/web/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/web/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/web/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/",
      method: "get",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
