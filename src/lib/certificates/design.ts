/**
 * Certificate template presentation model.
 *
 * The design lives inside the template's existing `criteria` JSON so existing
 * rows and the generic CRUD API keep working without a schema migration:
 *
 *   { "type": "quiz_mastery", "score": 90, "design": { ... }, "media": [ ... ] }
 *
 * Media is link-only. Uploaded files are served from the asset route, and
 * remote video/link attachments are referenced by URL so templates stay tiny.
 */

export type CertificateThemeKey = "aurora" | "parchment" | "royal" | "sunrise" | "forest";

export type CertificateTheme = {
  key: CertificateThemeKey;
  label: string;
  background: string;
  ink: string;
  muted: string;
  accent: string;
  panel: string;
};

export const CERTIFICATE_THEMES: CertificateTheme[] = [
  {
    key: "aurora",
    label: "Aurora",
    background: "linear-gradient(135deg, #071726 0%, #0f3d3e 48%, #221a4d 100%)",
    ink: "#f6fbff",
    muted: "rgba(226, 240, 255, 0.72)",
    accent: "#7ee3c4",
    panel: "rgba(255, 255, 255, 0.06)",
  },
  {
    key: "parchment",
    label: "Parchment",
    background: "linear-gradient(160deg, #fffdf6 0%, #f8efd9 55%, #f1e2c3 100%)",
    ink: "#3b2f1e",
    muted: "rgba(59, 47, 30, 0.66)",
    accent: "#b07d2b",
    panel: "rgba(176, 125, 43, 0.10)",
  },
  {
    key: "royal",
    label: "Royal",
    background: "linear-gradient(150deg, #191542 0%, #332f86 55%, #0d1229 100%)",
    ink: "#f4f2ff",
    muted: "rgba(226, 222, 255, 0.72)",
    accent: "#b3a2ff",
    panel: "rgba(255, 255, 255, 0.07)",
  },
  {
    key: "sunrise",
    label: "Sunrise",
    background: "linear-gradient(140deg, #fff7df 0%, #ffe0bf 48%, #fccfe3 100%)",
    ink: "#4a1d2a",
    muted: "rgba(74, 29, 42, 0.66)",
    accent: "#c2482b",
    panel: "rgba(194, 72, 43, 0.10)",
  },
  {
    key: "forest",
    label: "Forest",
    background: "linear-gradient(145deg, #042313 0%, #14532d 52%, #0b4f4a 100%)",
    ink: "#f1fdf4",
    muted: "rgba(220, 250, 232, 0.72)",
    accent: "#8ce99a",
    panel: "rgba(255, 255, 255, 0.06)",
  },
];

export function themeFor(key: string | undefined): CertificateTheme {
  return CERTIFICATE_THEMES.find((theme) => theme.key === key) ?? CERTIFICATE_THEMES[0];
}

export type CertificateMediaKind = "image" | "video" | "link";

export type CertificateMedia = {
  id: string;
  kind: CertificateMediaKind;
  title: string;
  url: string;
};

export type CertificateDesign = {
  theme: CertificateThemeKey;
  accent: string;
  organisation: string;
  subtitle: string;
  signatureName: string;
  signatureRole: string;
  sealText: string;
  logoUrl: string;
  media: CertificateMedia[];
};

export const CERTIFICATE_MEDIA_LIMIT = 8;

export const DEFAULT_CERTIFICATE_DESIGN: CertificateDesign = {
  theme: "aurora",
  accent: "",
  organisation: "MAKENNA LAB",
  subtitle: "for outstanding effort, focus and mastery of the learning goals.",
  signatureName: "",
  signatureRole: "Lead Learning Coach",
  sealText: "MASTERY",
  logoUrl: "",
  media: [],
};

const MEDIA_KINDS: CertificateMediaKind[] = ["image", "video", "link"];

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Only http(s) and same-origin asset paths are accepted, never script URLs. */
export function isSafeCertificateUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("/api/") || value.startsWith("/")) {
    return !value.startsWith("//") && !/[\s"'<>]/.test(value);
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Uploaded assets are developer-scoped; students read the public mirror. */
export function certificateAssetPublicUrl(url: string): string {
  const match = /^\/api\/developer\/resources\/([\w-]{1,64})$/.exec(url);
  return match ? `/api/certificates/assets/${match[1]}` : url;
}

export function guessMediaKind(url: string): CertificateMediaKind {
  const path = url.split("?")[0].toLowerCase();
  if (/\.(mp4|webm|ogv|mov)$/.test(path) || /youtube\.com|youtu\.be|vimeo\.com/.test(path)) return "video";
  if (/\.(png|jpe?g|gif|webp|avif|svg)$/.test(path)) return "image";
  return "link";
}

function parseMedia(value: unknown): CertificateMedia[] {
  if (!Array.isArray(value)) return [];
  const items: CertificateMedia[] = [];
  value.slice(0, CERTIFICATE_MEDIA_LIMIT).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const raw = entry as Record<string, unknown>;
    const url = text(raw.url, 2000);
    if (!isSafeCertificateUrl(url)) return;
    const kind = MEDIA_KINDS.includes(raw.kind as CertificateMediaKind)
      ? (raw.kind as CertificateMediaKind)
      : guessMediaKind(url);
    items.push({
      id: text(raw.id, 40) || `media-${index}`,
      kind,
      title: text(raw.title, 120) || (kind === "image" ? "Attachment" : kind === "video" ? "Video" : "Resource"),
      url,
    });
  });
  return items;
}

/**
 * Reads a design out of any stored criteria value. Older templates have no
 * design and simply fall back to the default modern certificate.
 */
export function parseCertificateDesign(criteria: unknown): CertificateDesign {
  let source: Record<string, unknown> = {};
  if (typeof criteria === "string") {
    try {
      const parsed: unknown = JSON.parse(criteria);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        source = parsed as Record<string, unknown>;
      }
    } catch {
      source = {};
    }
  } else if (criteria && typeof criteria === "object" && !Array.isArray(criteria)) {
    source = criteria as Record<string, unknown>;
  }

  const design =
    source.design && typeof source.design === "object" && !Array.isArray(source.design)
      ? (source.design as Record<string, unknown>)
      : source;

  const themeKey = text(design.theme, 20) as CertificateThemeKey;
  const accent = text(design.accent, 20);
  const logoUrl = text(design.logoUrl, 2000);

  return {
    theme: CERTIFICATE_THEMES.some((theme) => theme.key === themeKey) ? themeKey : DEFAULT_CERTIFICATE_DESIGN.theme,
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : "",
    organisation: text(design.organisation, 80) || DEFAULT_CERTIFICATE_DESIGN.organisation,
    subtitle: text(design.subtitle, 220) || DEFAULT_CERTIFICATE_DESIGN.subtitle,
    signatureName: text(design.signatureName, 80),
    signatureRole: text(design.signatureRole, 80) || DEFAULT_CERTIFICATE_DESIGN.signatureRole,
    sealText: text(design.sealText, 24) || DEFAULT_CERTIFICATE_DESIGN.sealText,
    logoUrl: isSafeCertificateUrl(logoUrl) ? logoUrl : "",
    media: parseMedia(source.media ?? design.media),
  };
}

/** Merges a design back into the stored criteria without dropping other keys. */
export function withCertificateDesign(
  criteria: unknown,
  design: CertificateDesign,
): Record<string, unknown> {
  let source: Record<string, unknown> = {};
  if (typeof criteria === "string") {
    try {
      const parsed: unknown = JSON.parse(criteria);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        source = parsed as Record<string, unknown>;
      }
    } catch {
      source = {};
    }
  } else if (criteria && typeof criteria === "object" && !Array.isArray(criteria)) {
    source = { ...(criteria as Record<string, unknown>) };
  }

  const rest = { ...source };
  delete rest.design;
  return {
    ...rest,
    design: {
      theme: design.theme,
      accent: design.accent,
      organisation: design.organisation,
      subtitle: design.subtitle,
      signatureName: design.signatureName,
      signatureRole: design.signatureRole,
      sealText: design.sealText,
      logoUrl: design.logoUrl,
    },
    media: design.media,
  };
}

/** YouTube/Vimeo links are embedded; everything else opens as a normal link. */
export function embeddableVideoUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = parsed.searchParams.get("v") ?? parsed.pathname.split("/embed/")[1];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "vimeo.com") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}
