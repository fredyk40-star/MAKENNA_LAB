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
          during learning sessions. We also collect limited first-party
          website events, such as landing-page call-to-action clicks and
          successful registrations, with the page path and event label only.
          These events do not include form details, a persistent visitor ID, or
          learner activity.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">2. How we use data</h2>
        <p className="mt-2">
          Data is used to authenticate learners, deliver progress, personalize
          AI tutor responses within the platform, and keep an immutable XP
          history for the learner. Website events are used to understand
          whether public pages and sign-up flows are working effectively.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">3. Parental consent</h2>
        <p className="mt-2">
          Because our learners are children, parent or guardian consent and
          oversight are required before learner access is enabled. Parents may
          review and manage their children&apos;s accounts at any time, and may
          withdraw consent from the child controls. Withdrawal revokes learner
          sessions immediately. Parents may also pause a learner account,
          disable the AI tutor, or request deletion of a child profile. Deletion
          requests are queued for administrative review; no data is removed
          automatically.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">4. AI processing</h2>
        <p className="mt-2">
          AI tutor conversations may be processed by trusted AI providers to
          generate responses. Messages are used only to fulfill the learning
          request and are not used to train unrelated third-party models. Child
          safety screening is mandatory: questions are screened on the server
          before being sent to the provider, and generated answers are moderated
          before display. We minimize child-related information sent to the
          provider: the question, a limited recent chat history, and short
          extracts from approved lessons only; unsafe questions are not sent.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">5. Sharing and retention</h2>
        <p className="mt-2">
          We do not sell personal data. Retention windows apply: AI tutor chats
          follow the configured retention window (default 30 days) and expired
          chats are purged, while other records such as audit logs may be kept
          longer for administration or legal obligations. Data is removed when
          accounts or learners are deleted, subject to those retention windows
          and legal obligations. Website event records are retained for up to
          30 days. Parents may request deletion of child
          profiles/data; requests are reviewed by an administrator before any
          data is removed.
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
