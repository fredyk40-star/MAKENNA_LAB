import type { CertificateDesign } from "@/lib/certificates/design";
import { themeFor } from "@/lib/certificates/design";

/**
 * Prints a single certificate sheet. Screen rendering and the print stylesheet
 * share this markup, so what the developer previews is what a learner prints.
 *
 * Sizing uses container-query units (cqw) so the sheet stays proportionally
 * correct from a 320px phone card up to a full-width desktop preview.
 */
export function CertificateCanvas({
  design,
  recipient,
  title,
  code,
  issuedAt,
  sample,
}: {
  design: CertificateDesign;
  recipient: string;
  title: string;
  code?: string;
  issuedAt?: string;
  sample?: boolean;
}) {
  const theme = themeFor(design.theme);
  const accent = design.accent || theme.accent;
  const name = recipient.trim() || (sample ? "Ama Mensah" : "Learner");
  const certificateTitle = title.trim() || "Learning achievement";

  return (
    <div
      className="certificate-print-sheet relative w-full overflow-hidden rounded-2xl"
      style={{
        containerType: "inline-size",
        aspectRatio: "1.414 / 1",
        background: theme.background,
        color: theme.ink,
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 18% 12%, ${accent}26, transparent 42%), radial-gradient(circle at 84% 88%, ${accent}1f, transparent 48%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{ inset: "2.2cqw", border: `0.32cqw solid ${accent}59`, borderRadius: "1.6cqw" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{ inset: "3.4cqw", border: `0.12cqw solid ${accent}33`, borderRadius: "1cqw" }}
      />

      <div
        className="relative flex h-full flex-col items-center justify-between text-center"
        style={{ padding: "6.2cqw 8cqw" }}
      >
        <div className="flex w-full items-center justify-center gap-[1.6cqw]">
          {design.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- certificate art can be a data-independent uploaded asset or remote URL
            <img
              src={design.logoUrl}
              alt=""
              className="object-contain"
              style={{ height: "6.4cqw", width: "6.4cqw", borderRadius: "50%", background: theme.panel }}
            />
          ) : null}
          <span
            className="font-semibold uppercase"
            style={{ fontSize: "2.3cqw", letterSpacing: "0.42cqw", color: theme.muted }}
          >
            {design.organisation}
          </span>
        </div>

        <div className="flex w-full flex-col items-center">
          <p
            className="font-semibold uppercase"
            style={{ fontSize: "2.1cqw", letterSpacing: "0.55cqw", color: accent }}
          >
            Certificate of achievement
          </p>
          <h2
            className="mt-[2.2cqw] font-serif font-semibold"
            style={{ fontSize: "8cqw", lineHeight: 1.02, letterSpacing: "-0.08cqw" }}
          >
            {name}
          </h2>
          <div
            aria-hidden
            className="mt-[2.4cqw]"
            style={{ width: "26cqw", height: "0.22cqw", background: `${accent}b3` }}
          />
          <p style={{ marginTop: "2.2cqw", fontSize: "2.35cqw", color: theme.muted }}>
            has successfully demonstrated
          </p>
          <p
            className="mt-[1cqw] font-semibold"
            style={{ fontSize: "4.2cqw", lineHeight: 1.16 }}
          >
            {certificateTitle}
          </p>
          <p
            className="mt-[1.8cqw] max-w-[82%]"
            style={{ fontSize: "2.15cqw", lineHeight: 1.45, color: theme.muted }}
          >
            {design.subtitle}
          </p>
        </div>

        <div className="flex w-full items-end justify-between gap-[3cqw]">
          <div className="flex-1 text-left">
            <p style={{ fontSize: "1.75cqw", letterSpacing: "0.3cqw", color: theme.muted }}>
              ISSUED
            </p>
            <p style={{ fontSize: "2.2cqw", fontWeight: 600 }}>{issuedAt ?? "—"}</p>
          </div>

          <div
            className="flex flex-col items-center justify-center"
            style={{
              height: "14cqw",
              width: "14cqw",
              borderRadius: "50%",
              border: `0.3cqw solid ${accent}99`,
              background: theme.panel,
              gap: "0.4cqw",
            }}
          >
            <span style={{ fontSize: "1.6cqw", letterSpacing: "0.2cqw", color: theme.muted }}>
              SEAL
            </span>
            <span
              className="font-semibold uppercase"
              style={{ fontSize: "2.05cqw", letterSpacing: "0.12cqw", color: accent }}
            >
              {design.sealText}
            </span>
            <span style={{ fontSize: "1.45cqw", color: theme.muted }}>MAKENNA LAB</span>
          </div>

          <div className="flex-1 text-right">
            <p
              className="font-serif"
              style={{ fontSize: "2.9cqw", borderTop: `0.14cqw solid ${theme.muted}`, paddingTop: "0.6cqw" }}
            >
              {design.signatureName || design.organisation}
            </p>
            <p style={{ fontSize: "1.75cqw", color: theme.muted }}>{design.signatureRole}</p>
          </div>
        </div>

        {code ? (
          <p
            className="absolute"
            style={{
              bottom: "2.4cqw",
              fontSize: "1.5cqw",
              letterSpacing: "0.16cqw",
              color: theme.muted,
              opacity: 0.85,
            }}
          >
            VERIFY {code}
          </p>
        ) : null}
      </div>
    </div>
  );
}
