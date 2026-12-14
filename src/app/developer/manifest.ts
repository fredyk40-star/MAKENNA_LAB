import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/developer/",
    name: "MAKENNA LAB Developer",
    short_name: "Makenna Dev",
    description: "Secure online workspace for MAKENNA LAB administrators.",
    start_url: "/developer/dashboard",
    scope: "/developer/",
    display: "standalone",
    display_override: ["standalone"],
    orientation: "any",
    background_color: "#f8fafc",
    theme_color: "#0f172a",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/developer/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/developer/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/developer/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Developer dashboard",
        short_name: "Dashboard",
        url: "/developer/dashboard",
        icons: [{ src: "/developer/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Manage users",
        short_name: "Users",
        url: "/developer/users",
        icons: [{ src: "/developer/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
