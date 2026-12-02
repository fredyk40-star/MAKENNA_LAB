import { z } from "zod";

const objectSchema = z.object({
  name: z.string().min(1).max(40),
  image: z.string().regex(/^\/images\/[a-z0-9-]+\.png$/),
});

const practiceQuestionSchema = z.object({
  prompt: z.string().min(1).max(250),
  answer: z.string().min(1).max(100),
  choices: z.array(z.string().min(1).max(100)).min(2).max(10),
  visual: z.string().max(500).optional(),
});

const practiceStateSchema = z.object({
  topic: z.enum(["counting", "names", "operations", "shapes", "money"]),
  length: z.union([z.literal(5), z.literal(10)]),
  questions: z.array(practiceQuestionSchema).min(1).max(10),
  index: z.number().int().min(0).max(9),
  answers: z.array(z.boolean()).max(10),
  selected: z.string().max(100).nullable(),
  answered: z.boolean(),
  finished: z.boolean(),
  feedback: z.string().max(250),
}).superRefine((state, context) => {
  if (state.questions.length !== state.length) {
    context.addIssue({ code: "custom", message: "Question count must match the selected quiz length." });
  }
  if (state.index >= state.questions.length) {
    context.addIssue({ code: "custom", message: "Current question index is out of range." });
  }
  if (state.answers.length > state.questions.length) {
    context.addIssue({ code: "custom", message: "Answer history is longer than the quiz." });
  }
});

export const childActivitySessionIds = [
  "number-learning",
  "count-objects",
  "number-practice",
  "daily-mission",
  "story-reader",
  "discovery-world",
] as const;

export type ChildActivitySessionId = (typeof childActivitySessionIds)[number];

export const childActivitySessionSchemas = {
  "number-learning": z.object({
    rangeIndex: z.number().int().min(0).max(4),
    numberIndex: z.number().int().min(0).max(49),
    count: z.number().int().min(0).max(1000),
    answer: z.number().int().min(0).max(1000).nullable(),
  }),
  "count-objects": z.object({
    mode: z.enum(["group", "missing", "compare"]),
    question: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("group"), item: objectSchema, amount: z.number().int().min(3).max(8) }),
      z.object({
        kind: z.literal("missing"),
        item: objectSchema,
        target: z.number().int().min(5).max(10),
        amount: z.number().int().min(1).max(9),
      }),
      z.object({
        kind: z.literal("compare"),
        item: objectSchema,
        left: z.number().int().min(2).max(8),
        right: z.number().int().min(2).max(10),
      }),
    ]),
    tapped: z.array(z.number().int().min(0).max(9)).max(10),
    choice: z.union([z.number().int().min(0).max(100), z.enum(["left", "right"])]).nullable(),
    feedback: z.string().max(250),
  }).superRefine((state, context) => {
    if (state.mode !== state.question.kind) {
      context.addIssue({ code: "custom", message: "Question mode does not match the saved activity." });
    }
    if (state.question.kind === "missing" && state.question.amount >= state.question.target) {
      context.addIssue({ code: "custom", message: "Missing-count question must have missing objects." });
    }
    if (state.question.kind === "compare" && state.question.left === state.question.right) {
      context.addIssue({ code: "custom", message: "Compare question must show different group sizes." });
    }
  }),
  "number-practice": practiceStateSchema,
  "daily-mission": practiceStateSchema,
  "story-reader": z.object({
    storyId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/),
    pageIndex: z.number().int().min(0).max(999),
    quizMode: z.boolean(),
    answers: z.array(z.string().max(200).nullable()).max(10),
  }),
  "discovery-world": z.object({
    featuredTopicId: z.enum([
      "animals-plants",
      "weather-watch",
      "healthy-habits",
      "transport-community",
    ]),
    featuredAnswer: z.string().max(100).nullable(),
    featuredSaved: z.boolean(),
    domain: z.enum([
      "All",
      "Animals & Habitats",
      "Plants & Farms",
      "Weather & Seasons",
      "Water & Rivers",
      "Healthy Body",
      "Space & Sky",
      "Energy & Light",
      "Materials & Matter",
      "Community & Transport",
      "Earth & Conservation",
    ]),
    search: z.string().max(120),
    page: z.number().int().min(1).max(2000),
    expeditionNumber: z.number().int().min(1).max(10000),
    expeditionAnswer: z.string().max(100).nullable(),
    expeditionSaved: z.boolean(),
  }).superRefine((state, context) => {
    if (state.featuredSaved && state.featuredAnswer === null) {
      context.addIssue({ code: "custom", message: "A saved featured answer is required." });
    }
    if (state.expeditionSaved && state.expeditionAnswer === null) {
      context.addIssue({ code: "custom", message: "A saved expedition answer is required." });
    }
  }),
} satisfies Record<ChildActivitySessionId, z.ZodType>;

export type ChildActivitySessionState<T extends ChildActivitySessionId> = z.infer<
  (typeof childActivitySessionSchemas)[T]
>;

export const childActivitySessionInfo: Record<
  ChildActivitySessionId,
  { title: string; href: string }
> = {
  "number-learning": {
    title: "Learn Numbers",
    href: "/child/123-numbers/learn",
  },
  "count-objects": {
    title: "Count Objects",
    href: "/child/123-numbers/count",
  },
  "number-practice": {
    title: "Practice & Assessments",
    href: "/child/123-numbers/practice",
  },
  "daily-mission": {
    title: "Today's 5-Minute Mission",
    href: "/child/123-numbers/practice?mission=1",
  },
  "story-reader": {
    title: "Story Reader",
    href: "/child/abc-learning/stories",
  },
  "discovery-world": {
    title: "Discovery World",
    href: "/child/discovery",
  },
};

export function isChildActivitySessionId(value: string): value is ChildActivitySessionId {
  return childActivitySessionIds.some((activityId) => activityId === value);
}
