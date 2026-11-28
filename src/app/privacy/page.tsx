import type { Metadata } from "next";
import { SimplePage } from "@/components/shared/SimplePage";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <SimplePage eyebrow="Legal" title="Privacy Policy">
      <p>
        MAKENNA LAB is committed to protecting children&rsquo;s privacy. The
        full policy will be published with the authentication and data layers in
        the next phases.
      </p>
    </SimplePage>
  );
}
