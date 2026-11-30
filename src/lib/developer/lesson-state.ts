import { AuthError } from "@/lib/auth/errors";

type LessonStateValues = {
  status?: unknown;
  isPublished?: unknown;
};

type CurrentLessonState = {
  status: string;
  isPublished: boolean | number;
};

const DRAFT_ONLY_MESSAGE = "Create lessons as drafts and use the review workflow.";
const WORKFLOW_ONLY_MESSAGE = "Use the lesson workflow to submit, approve, publish or archive.";

/**
 * Keeps bulk catalogue CRUD away from lesson state changes. Status changes must
 * go through setLessonWorkflow, which enforces transitions, MFA and audit logs.
 */
export function assertLessonStateEditAllowed(
  resourceKey: string,
  values: LessonStateValues,
  current?: CurrentLessonState,
): void {
  if (resourceKey !== "lessons") return;

  if (!current) {
    if (values.status !== undefined && values.status !== "draft") {
      throw new AuthError("invalid_input", DRAFT_ONLY_MESSAGE);
    }
    if (values.isPublished === true) {
      throw new AuthError("invalid_input", DRAFT_ONLY_MESSAGE);
    }
    return;
  }

  const statusChanged =
    values.status !== undefined && values.status !== current.status;
  const publishedChanged =
    values.isPublished !== undefined &&
    Boolean(values.isPublished) !== Boolean(current.isPublished);

  if (statusChanged || publishedChanged) {
    throw new AuthError("invalid_input", WORKFLOW_ONLY_MESSAGE);
  }
}
