import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "aissist",
    short_name: "aissist",
    description:
      "A realtime task manager that uses Gemini to suggest the tasks you missed.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF6EE",
    theme_color: "#19140F",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
