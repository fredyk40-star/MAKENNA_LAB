import type { ReactNode } from "react";
import { GraduationCap } from "lucide-react";

import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { PortalShell } from "@/components/layout/PortalShell";
import { TeacherNav } from "@/components/teacher/TeacherNav";
import type { PublicUser } from "@/lib/auth/dto";

export function TeacherShell({
  user,
  title,
  description,
  children,
}: {
  user: PublicUser;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <PortalShell
      eyebrow="Classroom"
      title={title}
      description={description}
      icon={GraduationCap}
      maxWidth="7xl"
      rail={
        <PortalSidebar label="Teaching">
          <TeacherNav user={user} />
        </PortalSidebar>
      }
    >
      {children}
    </PortalShell>
  );
}
