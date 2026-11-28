import type { MetadataRoute } from "next";

/**
 * Installable PWA so Sevent shows up in the Android share sheet next to WhatsApp:
 * TikTok / Instagram / YouTube → Share → Sevent opens "/?text=<link>" and starts reading the video.
 * iOS Safari has no Web Share Target support; there, Lena pastes the link (or uses a Shortcut).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sevent by SIXT",
    short_name: "Sevent",
    start_url: "/",
    display: "standalone",
    background_color: "#e6e6e2",
    theme_color: "#e6e6e2",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    share_target: {
      action: "/",
      method: "get",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
