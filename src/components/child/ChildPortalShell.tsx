"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import OfflineStatusBanner from "@/components/OfflineStatusBanner";
import { ChildNavigationHint } from "@/components/child/ChildNavigationHint";
import { ChildOfflinePackManager } from "@/components/child/ChildOfflinePackManager";
import { ChildTabBar } from "@/components/child/ChildTabBar";
import { ChildWorldSwitcher } from "@/components/child/ChildWorldSwitcher";
import { Navbar } from "@/components/shared/Navbar";
import type { ChildThemeId } from "@/lib/child-customization";

type Props = {
  children: ReactNode;
  resumeBanner?: ReactNode;
  authenticated: boolean;
  theme: ChildThemeId;
  avatarId?: string;
  firstName?: string;
};

export function ChildPortalShell({
  children,
  resumeBanner,
  authenticated,
  theme,
  avatarId,
  firstName,
}: Props) {
  const pathname = usePathname();
  // The login page shares this layout, so a soft navigation after logout can
  // keep the previous `authenticated` value mounted. Never render signed-in
  // chrome on the sign-in screen, even with a stale layout cache.
  const showSignedInChrome = authenticated && pathname !== "/child/login";

  return (
    <div
      className="min-h-screen bg-background pb-[calc(4.5rem+var(--makenna-safe-bottom))] md:pb-6"
      data-child-portal
      data-theme={theme}
    >
      <Navbar mode="portal" />
      <main className="animate-fade-in-up flex-1 px-3.5 pb-6 pt-[calc(var(--header-height)+var(--makenna-safe-top)+0.75rem)] sm:px-4">
        {showSignedInChrome && (
          <>
            <ChildWorldSwitcher avatarId={avatarId} firstName={firstName} />
            <OfflineStatusBanner />
            <ChildOfflinePackManager />
            <ChildNavigationHint />
            {resumeBanner}
          </>
        )}
        {children}
      </main>
      {showSignedInChrome && <ChildTabBar />}
    </div>
  );
}
