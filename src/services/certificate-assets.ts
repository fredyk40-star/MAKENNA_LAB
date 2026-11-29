import "server-only";

import { eq } from "drizzle-orm";

import { parseCertificateDesign } from "@/lib/certificates/design";
import { db } from "@/lib/db";
import { certificateTemplates } from "@/lib/db/schema";
import { readResourceAssetBytes } from "@/services/developer-admin";

/**
 * Learners are not developers, so uploaded certificate art cannot be served by
 * the developer asset route. Only files that an active certificate template
 * actually references are readable here; everything else stays private.
 */
export async function readPublicCertificateAsset(
  id: string,
): Promise<{ mimeType: string; bytes: ArrayBuffer } | null> {
  const templates = await db
    .select({ criteria: certificateTemplates.criteria })
    .from(certificateTemplates)
    .where(eq(certificateTemplates.isActive, true));

  const path = `/api/developer/resources/${id}`;
  const referenced = templates.some((template) => {
    const design = parseCertificateDesign(template.criteria);
    return design.logoUrl === path || design.media.some((item) => item.url === path);
  });
  if (!referenced) return null;

  return readResourceAssetBytes(id);
}
