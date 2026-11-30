# Admin Lesson Workflow — Simple Guide

## The 6 states (in order)

| State | What it means | Who can move it |
|-------|--------------|----------------|
| **draft** | Lesson is being written. Not visible to students. | MFA-verified super-admin |
| **submit** | Sends the draft for review. | MFA-verified super-admin |
| **in_review** | Lesson is waiting for approval. | MFA-verified super-admin |
| **approved** | Reviewed and ready, but not yet visible to students. | MFA-verified super-admin |
| **published** | Lesson is live and visible to students. | MFA-verified super-admin |
| **archived** | Lesson removed from active view but kept in the database. | MFA-verified super-admin |

## The rules (you cannot skip steps)

- `draft` → can only go to `submit` or `archive`
- `in_review` → can go to `approve` or back to `draft`
- `approved` → can go to `publish` or back to `draft`
- `published` → can only go to `archive`
- `archived` → can only go to `draft`

Invalid moves (the API rejects them):

- `draft` → `publish`
- `draft` → `approved`

## What happens each time a status changes

An audit log entry records:

- Who made the change
- What action was taken
- Previous status
- New status
- Any note the admin entered

The API `PATCH /api/developer/lessons/:id/workflow` enforces these checks:

1. CSRF token
2. Rate limiting
3. MFA-verified super-admin session
4. Valid state transition

## Why the generic Lessons editor returned 400

`PATCH /api/developer/lessons/:id` is for **content fields only** (title, description, ages and so on). It deliberately rejects attempts to change `status` or `isPublished`, because those fields must go through the workflow endpoint above.

A draft lesson with `isPublished: true` or `status: "published"` returns:

```text
400 Bad Request
Use the lesson workflow to submit, approve, publish or archive.
```

Use **Lessons → Workflow** to submit, approve, publish or archive. Use **Lessons → Edit** only for content details.

Failed requests are **not** written to the audit log. Only successful writes are audited, so a 400 will not appear there. The audit row for this lesson shows only `developer.lesson.create`; the lesson is still `draft` and unpublished.

## Real-world analogy

Think of it like a project board:

```text
[draft] → [submit] → [in review] → [approved] → [published] → [archived]
```

You can only move the card one step at a time. The board writes a note every time the card moves, so everyone knows what happened.

## Quick checklist

| If you want to… | Do this |
|----------------|---------|
| Start writing a lesson | Leave it in `draft`. |
| Ask for it to be reviewed | Click **Submit**. |
| Send it back for fixes | Reviewer sends it back to `draft`. |
| Make it visible to all students | Super-admin clicks **Publish**. |
| Remove it from the active list | Super-admin clicks **Archive**. |

## Permissions summary

- **Creator/reviewer**: may prepare lesson content, but the current workflow API requires a super-admin for every state change.
- **Super-admin**: submits, approves, publishes, archives and sends lessons back to `draft`. Requires an MFA-verified `super_admin` session and `developer.content.write`.

## Important: published vs deployed

Changing a lesson to `published` makes it active in the database. It does **not** deploy code. Web changes you make locally must still be committed, pushed, and deployed before they appear on `https://makenna-lab.vercel.app`.
