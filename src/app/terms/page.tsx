import type { Metadata } from "next";
import { SimplePage } from "@/components/shared/SimplePage";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <SimplePage eyebrow="Legal" title="Terms of Service">
      <p>
        The MAKENNA LAB terms of service will be published alongside the
        authentication and parental-consent workflows in an upcoming phase.
      </p>
    </SimplePage>
  );
}
