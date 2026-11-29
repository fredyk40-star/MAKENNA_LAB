import type { Metadata } from "next";
import { SimplePage } from "@/components/shared/SimplePage";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <SimplePage eyebrow="Legal" title="Terms of Service">
      <div className="text-left">
        <p className="mb-5">
          These Terms of Service (&quot;Terms&quot;) govern your use of the
          MAKENNA LAB platform, including the AI tutor, learning labs, quizzes,
          and progress tools (collectively, the &quot;Service&quot;).
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">1. Acceptance of terms</h2>
        <p className="mt-2">
          By creating an account, adding a child learner, or using MAKENNA
          LAB, you agree to these Terms and to our Privacy Policy. If you do not
          agree, please stop using the Service.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">2. Service scope</h2>
        <p className="mt-2">
          MAKENNA LAB provides AI-assisted educational content, quizzes,
          games, and progress tracking for children. The AI tutor generates
          learning responses; it does not replace professional teaching or
          medical/psychological advice.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">3. Accounts and parental consent</h2>
        <p className="mt-2">
          Parents or guardians create and manage learner accounts. Learner
          activity requires an active parent session. Parents are responsible
          for the PINs, content, and supervision of the child using the Service.
          Parents may withdraw consent at any time from the child controls, which
          immediately revokes learner sessions, and may request deletion of a
          child profile or its data. Such requests are reviewed by an
          administrator before any data is removed.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">4. Acceptable use</h2>
        <p className="mt-2">
          The Service may not be used for unlawful activity, attempts to disrupt
          the platform, or attempts to access another learner&apos;s data. Abuse
          may result in throttling or account limits.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">5. AI-generated content</h2>
        <p className="mt-2">
          AI tutor responses are generated assistance, not guaranteed factual
          instruction. Families should review generated explanations with the
          learner. Child-safety moderation is mandatory: questions are screened
          on the server before being sent to the AI provider and generated
          answers are moderated before display. To minimize what is shared, we
          send only the question, a limited recent chat history, and short
          extracts from approved lessons; unsafe questions are not sent.
          Retention windows apply to stored learning and AI chat data.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">6. Intellectual property</h2>
        <p className="mt-2">
          The MAKENNA LAB name, branding, curriculum content, and software are
          protected intellectual property. Learner-generated work within the
          platform remains subject to the parent&apos;s control.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">7. Disclaimers and liability</h2>
        <p className="mt-2">
          The Service is provided &quot;as is&quot; without warranties of
          uninterrupted availability. To the extent permitted by law, MAKENNA
          LAB is not liable for indirect or consequential damages arising from
          use of the Service.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">8. Changes and termination</h2>
        <p className="mt-2">
          These Terms may be updated; continued use after changes constitutes
          acceptance. The Service may be modified or discontinued, with notice
          where practical.
        </p>

        <h2 className="mt-6 text-lg font-bold text-foreground">9. Contact</h2>
        <p className="mt-2">
          Questions about these Terms can be sent through the contact channels
          listed on the MAKENNA LAB website.
        </p>
      </div>
    </SimplePage>
  );
}
