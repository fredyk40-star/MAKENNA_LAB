import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";

import { DeveloperCard } from "@/components/developer/DeveloperCard";
import { DeveloperShell } from "@/components/developer/DeveloperShell";
import { SupportChatInbox } from "@/components/developer/SupportChatInbox";
import { requireDeveloperPage } from "@/lib/developer/context";
import { getDeveloperSupportUnreadCount, listDeveloperSupportChats } from "@/services/support-chat";

export const metadata: Metadata = { title: "Student Chats | MAKENNA LAB Developer" };
export const dynamic = "force-dynamic";

export default async function DeveloperSupportChatsPage() {
  const context = await requireDeveloperPage();
  const [chats, unreadCount] = await Promise.all([listDeveloperSupportChats(), getDeveloperSupportUnreadCount()]);
  const initialChats = chats.map((c) => ({
    id: c.id,
    childName: c.childName,
    subject: c.subject,
    status: c.status,
    updatedAt: c.updatedAt.toISOString(),
    expiresAt: c.expiresAt.toISOString(),
    unreadCount: c.unreadCount,
    childProfile: c.childProfile,
    lastMessage: c.lastMessage
      ? {
          body: c.lastMessage.body,
          senderType: c.lastMessage.senderType,
          senderName: c.lastMessage.senderName,
          createdAt: c.lastMessage.createdAt.toISOString(),
        }
      : null,
  }));
  return (
    <DeveloperShell
      user={context.user}
      eyebrow="Support"
      title="Student messages"
      description="Messages and problem reports sent by students from the in-app help button. Chats expire after 3 days."
    >
      <DeveloperCard title={`Student chats${unreadCount > 0 ? ` (${unreadCount} new)` : ""}`} description="Every conversation shows the learner's name, class and latest message. Old chats are auto-removed after 3 days." icon={MessageCircle} tone="sky">
        <SupportChatInbox initialChats={initialChats} />
      </DeveloperCard>
    </DeveloperShell>
  );
}
