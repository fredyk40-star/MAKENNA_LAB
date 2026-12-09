import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";

import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { SupportInbox } from "@/components/developer/SupportInbox";
import { requireDeveloperPage } from "@/lib/developer/context";
import { getSupportMessages } from "@/services/developer-admin";
import { getDeveloperSupportUnreadCount } from "@/services/support-chat";

export const metadata: Metadata = { title: "Support | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const context = await requireDeveloperPage();
  const [messages, chatUnread] = await Promise.all([
    getSupportMessages(context.user.id),
    getDeveloperSupportUnreadCount(),
  ]);

  return (
    <DeveloperShell
      user={context.user}
      eyebrow="Support"
      title="Support inbox"
      description="Messages sent through the public contact form, delivered directly to your developer account."
    >
      <DeveloperCard
        title="Contact messages"
        description="Newest first. Mark the inbox as reviewed once you have handled the enquiries."
        icon={Inbox}
        tone="emerald"
        action={
          <div className="flex gap-2">
            <Link
              href="/developer/support/chats"
              className="relative rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-400/15"
            >
              Student chats
              {chatUnread > 0 && (
                <span className="ml-2 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                  {chatUnread > 99 ? "99+" : chatUnread}
                </span>
              )}
            </Link>
            <Link
              href="/developer/notifications"
              className="rounded-full border border-foreground/15 px-4 py-2 text-xs font-semibold text-foreground/75 transition hover:bg-foreground/10"
            >
              All notifications
            </Link>
          </div>
        }
      >
        <SupportInbox messages={messages} />
      </DeveloperCard>
    </DeveloperShell>
  );
}
