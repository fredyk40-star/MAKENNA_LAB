import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { localizeLessonForChild } from "@/services/localization";
import { getStudentLesson } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

type OfflineLesson = {
  id: string;
  title: string;
  subjectName: string;
  description: string | null;
  estimatedMinutes: number;
  objectives: string[];
  sections: Array<{
    id: string;
    title: string;
    content: string | null;
    examples: string[];
    exercises: Array<{ id: string; prompt: string }>;
    resources: Array<{ title: string; type: string; url: string }>;
  }>;
};

/**
 * Returns only approved lesson content that is safe to cache in the browser.
 * Progress, XP, curriculum mapping IDs, exercise answer keys, authenticated
 * resource URLs and every student/parent/developer field are intentionally absent.
 */
function toOfflineLesson(lesson: Awaited<ReturnType<typeof getStudentLesson>>): OfflineLesson {
  return {
    id: lesson.id,
    title: lesson.title,
    subjectName: lesson.subjectName,
    description: lesson.description,
    estimatedMinutes: lesson.estimatedMinutes,
    objectives: lesson.objectives.map((objective) => objective.description),
    sections: lesson.sections.map((section) => ({
      id: section.id,
      title: section.title,
      content: section.content,
      examples: section.examples,
      exercises: section.exercises.map((exercise) => ({
        id: exercise.id,
        prompt: exercise.prompt,
      })),
      resources: section.resources
        .filter((resource) => resource.url.startsWith("/") && !resource.url.startsWith("/api/"))
        .map((resource) => ({
          title: resource.title ?? resource.type,
          type: resource.type,
          url: resource.url,
        })),
    })),
  };
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const { id } = await params;
    const lesson = await localizeLessonForChild(identity.id, await getStudentLesson(identity.id, id));

    return NextResponse.json(
      { ok: true, lesson: toOfflineLesson(lesson) },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "X-Makenna-Offline-Lesson": "1",
        },
      },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
