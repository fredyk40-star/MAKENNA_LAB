"use client";

import type { ReactNode } from "react";

import OfflineStatusBanner from "@/components/OfflineStatusBanner";
import { ChildNavigationHint } from "@/components/child/ChildNavigationHint";
import { ChildOfflinePackManager } from "@/components/child/ChildOfflinePackManager";
import { ChildTabBar } from "@/components/child/ChildTabBar";
import { ChildWorldSwitcher } from "@/components/child/ChildWorldSwitcher";
import { Navbar } from "@/components/shared/Navbar";
import type { ChildThemeId } from "@/lib/child-customization";

type Props = {
  children: ReactNode;
  authenticated: boolean;
  theme: ChildThemeId;
  avatarId?: string;
  firstName?: string;
};

export function ChildPortalShell({
  children,
  authenticated,
  theme,
  avatarId,
  firstName,
}: Props) {
  return (
    <div
      className="min-h-screen bg-background pb-20 md:pb-6"
      data-child-portal
      data-theme={theme}
    >
      <Navbar mode="portal" />
      <main className="animate-fade-in-up flex-1 px-4 pb-6 pt-20">
        {authenticated && (
          <>
            <ChildWorldSwitcher avatarId={avatarId} firstName={firstName} />
            <OfflineStatusBanner />
            <ChildOfflinePackManager />
            <ChildNavigationHint />
          </>
        )}
        {children}
      </main>
      {authenticated && <ChildTabBar />}
    </div>
  );
}
