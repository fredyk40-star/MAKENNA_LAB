import type { Metadata, Viewport } from "next";

import { DeveloperPwaRuntime } from "@/components/developer/DeveloperPwaRuntime";

export const metadata: Metadata = {
  applicationName: "MAKENNA LAB Developer",
  manifest: "/developer/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/developer/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/developer/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/developer/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Makenna Dev",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  viewportFit: "cover",
};

export default function DeveloperLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <DeveloperPwaRuntime>{children}</DeveloperPwaRuntime>;
}
