import { ExternalLink, Puzzle } from "lucide-react";

import { StudentCard } from "@/components/student/StudentCard";
import type { KidsApp } from "@/lib/webview/kids-apps";

function assetHref(assetPath: string): string {
  return `/webview-assets/${assetPath.split("/").map(encodeURIComponent).join("/")}`;
}

/** Links the student portal to the self-hosted kid-safe app launcher. */
export function KidSafeAppsCard({ apps }: { apps: KidsApp[] }) {
  if (apps.length === 0) return null;

  return (
    <StudentCard
      title="Kid-safe apps"
      description="Ad-free, no-login games that open outside your lessons and keep you inside Makenna."
      icon={Puzzle}
      tone="sky"
      action={
        <a
          href="/webview-assets/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-sky-300/30 px-4 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-400/15"
        >
          Open apps <ExternalLink className="size-3.5" aria-hidden />
        </a>
      }
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {apps.map((app) => (
          <li key={app.path}>
            <a
              href={assetHref(app.path)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full flex-col rounded-2xl border border-foreground/10 bg-black/20 p-4 transition hover:border-sky-300/40 hover:bg-sky-400/10"
            >
              <span className="font-semibold text-foreground">{app.title}</span>
              {app.description && (
                <span className="mt-1 text-xs leading-relaxed text-foreground/50">{app.description}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </StudentCard>
  );
}
