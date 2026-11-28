import type { Metadata } from "next";
import { SimplePage } from "@/components/shared/SimplePage";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <SimplePage eyebrow="Legal" title="Privacy Policy">
      <div className="text-left">
        <p className="mb-5">
          MAKENNA LAB (&quot;we&quot;, &quot;us&quot;) is an AI-powered
          educational platform for children. This Privacy Policy explains what
          data we handle and how we protect it.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">1. Data we collect</h2>
        <p className="mt-2">
          We collect the information needed to operate learning accounts:
          parent account details, learner profiles created by parents,
          learning progress, quiz and game results, and AI tutor messages sent
          during learning sessions.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">2. How we use data</h2>
        <p className="mt-2">
          Data is used to authenticate learners, deliver progress, personalize
          AI tutor responses within the platform, and keep an immutable XP
          history for the learner.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">3. Parental consent</h2>
        <p className="mt-2">
          Because our learners are children, parent or guardian consent and
          oversight are required before learner access is enabled. Parents may
          review and manage their children&apos;s accounts at any time.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">4. AI processing</h2>
        <p className="mt-2">
          AI tutor conversations may be processed by trusted AI providers to
          generate responses. Messages are used only to fulfill the learning
          request and are not used to train unrelated third-party models.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">5. Sharing and retention</h2>
        <p className="mt-2">
          We do not sell personal data. Data is retained for the operation of
          the Service and removed when accounts or learners are deleted, subject
          to legal retention obligations.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">6. Security</h2>
        <p className="mt-2">
          Access is protected by authenticated sessions, CSRF protections, and
          encrypted transport. Learning progress uses an immutable audit trail.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">7. Changes and contact</h2>
        <p className="mt-2">
          This policy may be updated. Questions about privacy can be sent
          through the contact channels listed on the MAKENNA LAB website.
        </p>
      </div>
    </SimplePage>
  );
}
