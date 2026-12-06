import { and, eq, sql } from "drizzle-orm";

import { db } from "./index";
import {
  curricula,
  curriculumSubjects,
  educationLevels,
  lessonCurriculumMap,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessons,
  lessonSections,
  questionOptions,
  questions,
  quizzes,
  strands,
  subjectEducationLevels,
  subjects,
} from "./schema";

/**
 * Pilot JHS subject: Religious and Moral Education.
 *
 * Ghana's JHS curriculum treats RME as its own learning area, so this content
 * is seeded against the `jhs-rme` subject rather than relabelled core content.
 * The pilot is idempotent and self-healing: if the GES curriculum import is not
 * present, it creates a minimal published curriculum, subject and strands so
 * the four lessons and four quizzes still work.
 */

const CURRICULUM_CODE = "ges-ccp-jhs";
const CURRICULUM_ID = "curriculum-ges-ccp-jhs-pilot";
const SUBJECT_CODE = "jhs-rme";
const SUBJECT_ID = "subject-jhs-rme";
const CURRICULUM_SUBJECT_ID = "curriculum-subject-jhs-rme";

type StrandSeed = { code: string; name: string };

const STRANDS: StrandSeed[] = [
  { code: "1", name: "God, His Creation and Attributes" },
  { code: "4", name: "Religious Leaders and Personalities" },
  { code: "5", name: "Ethics and Moral Life" },
  { code: "6", name: "Religion and Economic Life" },
];

type ExerciseSeed = { id: string; prompt: string; answer: string };
type LessonSeed = {
  id: string;
  code: string;
  title: string;
  description: string;
  strandCode: string;
  objective: string;
  sections: Array<{ title: string; content: string; examples: string }>;
  exercises: [ExerciseSeed, ExerciseSeed];
  quiz: {
    id: string;
    title: string;
    questions: Array<{
      prompt: string;
      explanation: string;
      options: [string, string, string, string];
      correctIndex: 0 | 1 | 2 | 3;
    }>;
  };
};

const LESSON_SEEDS: LessonSeed[] = [
  {
    id: "l-rme-creation",
    code: "rme-god-creation",
    title: "God's Creation and Our Care",
    description: "What religious traditions teach about God's attributes and the human duty to care for creation.",
    strandCode: "1",
    objective: "I can name attributes of God and explain one way people care for creation.",
    sections: [
      {
        title: "Learn",
        content:
          "Religious traditions in Ghana teach that God is the creator of the heavens, the earth and every living thing. Many faiths describe God as all-powerful, all-knowing, loving and merciful. Because life is seen as a gift, people are expected to treat the natural world with respect and to share its resources fairly.",
        examples: "Attributes to remember: all-powerful, all-knowing, loving, merciful, creator.",
      },
      {
        title: "See an example",
        content:
          "Ama's class noticed that plastic waste was blocking the school drain. They organised a clean-up, sorted the plastic for recycling and planted shade trees along the compound wall. Their teacher explained that caring for creation is part of living faithfully.",
        examples: "The class turned a dirty drain into a cleaner, safer and greener school compound.",
      },
      {
        title: "Guided practice",
        content:
          "Read the learning text again and underline two attributes of God. Then list one action your family or school can take to protect water, soil, trees or animals. Explain how that action shows respect for creation.",
        examples: "Example action: cover drinking water so it stays clean.",
      },
      {
        title: "Quick check",
        content:
          "You are ready to check your understanding. Answer both questions below to show that you can name what faith teaches about God and creation, and that you can explain one responsible action.",
        examples: "Think about one attribute of God and one way to care for the environment.",
      },
    ],
    exercises: [
      {
        id: "ex-rme-creation-1",
        prompt: "Which word describes the belief that God made the heavens, the earth and every living thing?",
        answer: "creation",
      },
      {
        id: "ex-rme-creation-2",
        prompt: "Should people care for creation: yes or no?",
        answer: "yes",
      },
    ],
    quiz: {
      id: "qz-rme-creation",
      title: "God's Creation and Our Care Quiz",
      questions: [
        {
          prompt: "Which attribute means God knows everything?",
          explanation: "All-knowing means God has complete knowledge.",
          options: ["All-knowing", "All-powerful", "Merciful", "Creator"],
          correctIndex: 0,
        },
        {
          prompt: "What is stewardship of creation?",
          explanation: "Stewardship is the responsible care of something entrusted to you.",
          options: [
            "Caring for creation responsibly",
            "Ignoring the environment",
            "Selling every natural resource",
            "Keeping all resources for one person",
          ],
          correctIndex: 0,
        },
        {
          prompt: "Which action best shows care for creation at school?",
          explanation: "Planting and protecting trees improves the environment for everyone.",
          options: ["Planting and protecting trees", "Blocking drains with plastic", "Wasting clean water", "Burning rubbish near classrooms"],
          correctIndex: 0,
        },
      ],
    },
  },
  {
    id: "l-rme-leaders",
    code: "rme-religious-leaders",
    title: "Religious Leaders and Moral Teachings",
    description: "How religious leaders guide communities and teach values such as peace, compassion and respect.",
    strandCode: "4",
    objective: "I can explain the role of a religious leader and name a value they teach.",
    sections: [
      {
        title: "Learn",
        content:
          "A religious leader guides a faith community in worship, teaching and service. Imams, pastors, priests, catechists, traditional religious leaders and elders all help people understand right and wrong. Across Ghana's faith communities, leaders commonly teach peace, compassion, honesty and respect for other people.",
        examples: "Values taught by religious leaders include peace, compassion, honesty and respect.",
      },
      {
        title: "See an example",
        content:
          "When two families in a town disagreed over a shared path, the local imam and the pastor met with both families. They listened to each side, reminded everyone of the value of peace and helped the families agree on a fair solution.",
        examples: "The leaders did not take sides; they guided the families toward peace and fairness.",
      },
      {
        title: "Guided practice",
        content:
          "Choose one religious leader you know about. Write what community they guide and two values they teach. Then describe one way those values could solve a disagreement at school or at home.",
        examples: "Example: a pastor teaches compassion, so a classmate who is left out is invited to join a game.",
      },
      {
        title: "Quick check",
        content:
          "Answer the two checks below to show that you understand the role of a religious leader and the values they teach.",
        examples: "Remember: leaders guide, teach and serve their communities.",
      },
    ],
    exercises: [
      {
        id: "ex-rme-leaders-1",
        prompt: "What do we call a person who guides a faith community in worship and teaching?",
        answer: "religious leader|leader",
      },
      {
        id: "ex-rme-leaders-2",
        prompt: "Should religious leaders encourage peace: yes or no?",
        answer: "yes",
      },
    ],
    quiz: {
      id: "qz-rme-leaders",
      title: "Religious Leaders Quiz",
      questions: [
        {
          prompt: "What is one main role of a religious leader?",
          explanation: "Religious leaders guide their communities in worship, teaching and service.",
          options: ["Guiding a faith community", "Selling market goods", "Driving a trotro", "Designing buildings"],
          correctIndex: 0,
        },
        {
          prompt: "Which value do religious leaders commonly teach?",
          explanation: "Compassion is a shared value across Ghana's faith communities.",
          options: ["Compassion", "Greed", "Dishonesty", "Bullying"],
          correctIndex: 0,
        },
        {
          prompt: "Is it important to respect people of other faiths: yes or no?",
          explanation: "Respect for others is a shared moral teaching in Ghana's multi-faith society.",
          options: ["Yes", "No", "Only during festivals", "Only if they are older"],
          correctIndex: 0,
        },
      ],
    },
  },
  {
    id: "l-rme-honesty",
    code: "rme-honesty-integrity",
    title: "Honesty and Integrity in Everyday Life",
    description: "Why truthfulness and fair dealing matter at home, at school and in the community.",
    strandCode: "5",
    objective: "I can explain honesty and integrity and apply them to an everyday choice.",
    sections: [
      {
        title: "Learn",
        content:
          "Honesty means telling the truth and not deceiving others. Integrity means doing what is right even when nobody is watching. Both values build trust, and trust makes families, schools and businesses work well. A person with integrity keeps promises, returns what is not theirs and refuses to cheat.",
        examples: "Honesty is about truth; integrity is about doing right even without an audience.",
      },
      {
        title: "See an example",
        content:
          "Kojo found a purse with 50 cedis on the school path. He could have kept it, but he took it to the office. The owner was a market trader who needed the money for her goods. Kojo's honesty helped a whole family that day.",
        examples: "Returning the purse protected the owner and showed strong integrity.",
      },
      {
        title: "Guided practice",
        content:
          "Write down one honest choice you made recently and one choice that was hard. For the hard choice, explain what made it difficult and what helped you choose the right action. Then describe how the choice affected other people.",
        examples: "Example: admitting you broke a ruler helps the teacher plan a repair instead of blaming the wrong person.",
      },
      {
        title: "Quick check",
        content:
          "Demonstrate your understanding by answering both checks about honesty and integrity.",
        examples: "Remember: honesty builds trust and protects other people.",
      },
    ],
    exercises: [
      {
        id: "ex-rme-honesty-1",
        prompt: "What do we call telling the truth even when it is difficult?",
        answer: "honesty",
      },
      {
        id: "ex-rme-honesty-2",
        prompt: "If you find a lost cedi at school, what should you do with it?",
        answer: "return it|hand it in|give it to the teacher",
      },
    ],
    quiz: {
      id: "qz-rme-honesty",
      title: "Honesty and Integrity Quiz",
      questions: [
        {
          prompt: "What does integrity mean?",
          explanation: "Integrity is doing what is right even when nobody is watching.",
          options: [
            "Doing what is right even when nobody is watching",
            "Doing what is popular",
            "Avoiding every choice",
            "Only telling the truth when it is easy",
          ],
          correctIndex: 0,
        },
        {
          prompt: "A shopkeeper gives you too much change. What is the honest action?",
          explanation: "Returning the extra change protects the shopkeeper and keeps the price fair.",
          options: ["Return the extra change", "Keep it secretly", "Give it to a friend", "Spend it quickly"],
          correctIndex: 0,
        },
        {
          prompt: "Why is honesty important in a community?",
          explanation: "Honesty builds the trust that families, schools and businesses depend on.",
          options: ["It builds trust", "It makes work harder", "It hides mistakes", "It helps people cheat"],
          correctIndex: 0,
        },
      ],
    },
  },
  {
    id: "l-rme-work",
    code: "rme-work-money",
    title: "Work, Money and Fair Choices",
    description: "Religious values for daily work, fair prices, saving and caring for those in need.",
    strandCode: "6",
    objective: "I can connect religious values with fair work, fair prices and responsible money choices.",
    sections: [
      {
        title: "Learn",
        content:
          "Many faiths teach that work should be honest and that money should be used fairly. A fair price reflects the work and materials behind a product. Saving helps families prepare for difficult times, and caring for people in need is a shared religious duty. Cheating customers or workers harms trust and the whole community.",
        examples: "Fair work, fair prices, saving and generosity are connected values.",
      },
      {
        title: "See an example",
        content:
          "Mama Akosua sells bread at the market. She measures the price fairly, keeps clean records and saves a little each week for school fees. When a neighbour could not pay one week, she gave credit and wrote it down so both sides would remember clearly.",
        examples: "Mama Akosua combined fair trading, record-keeping and kindness.",
      },
      {
        title: "Guided practice",
        content:
          "Describe a fair way to handle money in each situation: a shopkeeper gives the wrong change; a worker is asked to lie about a delivery; a family must choose between a want and a need. Explain which value guided your choice.",
        examples: "Example: choose a need first, then save for the want.",
      },
      {
        title: "Quick check",
        content:
          "Answer the checks to show that you can connect religious values with fair work and responsible money choices.",
        examples: "Remember: fairness, honesty and generosity shape good economic choices.",
      },
    ],
    exercises: [
      {
        id: "ex-rme-work-1",
        prompt: "What do we call the money a worker earns for their work?",
        answer: "wage|salary|wages",
      },
      {
        id: "ex-rme-work-2",
        prompt: "Is it fair to cheat a customer: yes or no?",
        answer: "no",
      },
    ],
    quiz: {
      id: "qz-rme-work",
      title: "Work, Money and Fair Choices Quiz",
      questions: [
        {
          prompt: "What does a fair price should reflect?",
          explanation: "A fair price reflects the work, materials and care behind a product.",
          options: [
            "The work and materials behind a product",
            "Whatever the buyer can be tricked into paying",
            "The seller's mood only",
            "The colour of the packaging only",
          ],
          correctIndex: 0,
        },
        {
          prompt: "Why is saving money useful for a family?",
          explanation: "Savings help a family prepare for emergencies and future needs.",
          options: ["It prepares for future needs", "It makes work unnecessary", "It guarantees wealth", "It avoids all planning"],
          correctIndex: 0,
        },
        {
          prompt: "Which choice best shows a religious value at work?",
          explanation: "Dealing honestly with customers reflects honesty and fairness.",
          options: ["Dealing honestly with customers", "Overcharging visitors", "Hiding broken goods", "Keeping workmates' wages"],
          correctIndex: 0,
        },
      ],
    },
  },
];

async function ensureCurriculum(): Promise<string> {
  const [existing] = await db
    .select({ id: curricula.id })
    .from(curricula)
    .where(eq(curricula.code, CURRICULUM_CODE))
    .limit(1);
  if (existing) return existing.id;

  await db.insert(curricula).values({
    id: CURRICULUM_ID,
    code: CURRICULUM_CODE,
    name: "Ghana Common Core Programme (JHS)",
    framework: "ges_ccp",
    version: "1.0",
    status: "published",
    description: "Pilot JHS learning areas used by the MAKENNA LAB student portal.",
    sourceReference: "Ghana Common Core Programme (JHS) learning areas.",
  }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
  return CURRICULUM_ID;
}

export async function seedJhsRmePilot(): Promise<{
  seeded: boolean;
  lessons: number;
  quizzes: number;
}> {
  const curriculumId = await ensureCurriculum();

  await db.insert(subjects).values({
    id: SUBJECT_ID,
    curriculumId,
    code: SUBJECT_CODE,
    name: "Religious and Moral Education",
    description: "God and creation, religious leaders, moral life and economic values for JHS learners.",
    displayOrder: 40,
    iconName: "HeartHandshake",
    color: "amber",
    isActive: true,
    minAge: 12,
    maxAge: 15,
  }).onDuplicateKeyUpdate({
    set: {
      name: sql`values(name)`,
      description: sql`values(description)`,
      iconName: sql`values(icon_name)`,
      color: sql`values(color)`,
      isActive: sql`true`,
      minAge: sql`values(min_age)`,
      maxAge: sql`values(max_age)`,
    },
  });

  const [subjectRow] = await db
    .select({ id: subjects.id, curriculumId: subjects.curriculumId })
    .from(subjects)
    .where(and(eq(subjects.code, SUBJECT_CODE), eq(subjects.curriculumId, curriculumId)))
    .limit(1);
  if (!subjectRow) return { seeded: false, lessons: 0, quizzes: 0 };

  await db.insert(curriculumSubjects).values({
    id: CURRICULUM_SUBJECT_ID,
    curriculumId,
    subjectId: subjectRow.id,
  }).onDuplicateKeyUpdate({ set: { id: sql`id` } });

  const [curriculumSubject] = await db
    .select({ id: curriculumSubjects.id })
    .from(curriculumSubjects)
    .where(and(
      eq(curriculumSubjects.curriculumId, curriculumId),
      eq(curriculumSubjects.subjectId, subjectRow.id),
    ))
    .limit(1);
  if (!curriculumSubject) return { seeded: false, lessons: 0, quizzes: 0 };

  const existingStrands = await db
    .select({ id: strands.id, code: strands.code })
    .from(strands)
    .where(eq(strands.curriculumSubjectId, curriculumSubject.id))
    .orderBy(strands.code);
  const strandByCode = new Map(existingStrands.map((strand) => [strand.code ?? "", strand.id]));

  const missingStrands = STRANDS.filter((strand) => !strandByCode.has(strand.code));
  if (missingStrands.length > 0) {
    await db.insert(strands).values(
      missingStrands.map((strand) => ({
        id: `strand-rme-pilot-${strand.code}`,
        curriculumSubjectId: curriculumSubject.id,
        code: strand.code,
        name: strand.name,
        description: `${strand.name} strand for the JHS Religious and Moral Education pilot.`,
        sourceReference: "Ghana Common Core Programme (JHS), Religious and Moral Education.",
      })),
    ).onDuplicateKeyUpdate({ set: { name: sql`values(name)` } });
    const created = await db
      .select({ id: strands.id, code: strands.code })
      .from(strands)
      .where(eq(strands.curriculumSubjectId, curriculumSubject.id));
    for (const strand of created) {
      if (strand.code) strandByCode.set(strand.code, strand.id);
    }
  }

  const [jhsLevel] = await db
    .select({ id: educationLevels.id })
    .from(educationLevels)
    .where(eq(educationLevels.code, "jhs"))
    .limit(1);
  if (jhsLevel) {
    await db.insert(subjectEducationLevels).values({
      subjectId: subjectRow.id,
      educationLevelId: jhsLevel.id,
      isAvailable: true,
      displayName: "Religious and Moral Education",
      description: "God and creation, religious leaders, moral life and economic values.",
    }).onDuplicateKeyUpdate({
      set: {
        isAvailable: sql`true`,
        displayName: sql`coalesce(display_name, values(display_name))`,
        description: sql`coalesce(description, values(description))`,
      },
    });
  }

  const lessonRows = LESSON_SEEDS.map((lesson, index) => ({
    id: lesson.id,
    subjectId: subjectRow.id,
    code: lesson.code,
    title: lesson.title,
    description: lesson.description,
    difficulty: 3,
    estimatedMinutes: 20,
    isPublished: true,
    sortOrder: 400 + index,
    minAge: 12,
    maxAge: 15,
    xpReward: 35,
    status: "published",
  }));
  const sectionRows = LESSON_SEEDS.flatMap((lesson) =>
    lesson.sections.map((section, index) => ({
      id: `sec-${lesson.id.slice(2)}-${index + 1}`,
      lessonId: lesson.id,
      position: index + 1,
      title: section.title,
      content: section.content,
      examples: section.examples,
    })),
  );
  const exerciseRows = LESSON_SEEDS.flatMap((lesson) =>
    lesson.exercises.map((exercise, index) => ({
      id: exercise.id,
      lessonId: lesson.id,
      sectionId: `sec-${lesson.id.slice(2)}-${index + 3}`,
      position: 1,
      prompt: exercise.prompt,
      expectedAnswer: exercise.answer,
    })),
  );
  const objectiveRows = LESSON_SEEDS.map((lesson) => ({
    id: `obj-${lesson.id.slice(2)}`,
    lessonId: lesson.id,
    position: 1,
    description: lesson.objective,
  }));
  const legacyMapRows = LESSON_SEEDS.map((lesson) => ({
    id: `map-${lesson.id.slice(2)}`,
    lessonId: lesson.id,
    curriculumSubjectId: curriculumSubject.id,
  }));
  const fullMapRows = LESSON_SEEDS.map((lesson) => ({
    id: `fm-${lesson.id.slice(2)}`,
    lessonId: lesson.id,
    curriculumId,
    curriculumSubjectId: curriculumSubject.id,
    strandId: strandByCode.get(lesson.strandCode) ?? null,
    sourceReference: "Ghana Common Core Programme (JHS), Religious and Moral Education.",
  }));

  await db.insert(lessons).values(lessonRows).onDuplicateKeyUpdate({
    set: {
      title: sql`values(title)`,
      description: sql`values(description)`,
      difficulty: sql`values(difficulty)`,
      estimatedMinutes: sql`values(estimated_minutes)`,
      isPublished: sql`values(is_published)`,
      sortOrder: sql`values(sort_order)`,
      minAge: sql`values(min_age)`,
      maxAge: sql`values(max_age)`,
      xpReward: sql`values(xp_reward)`,
      status: sql`values(status)`,
    },
  });
  await db.insert(lessonSections).values(sectionRows).onDuplicateKeyUpdate({
    set: {
      position: sql`values(position)`,
      title: sql`values(title)`,
      content: sql`values(content)`,
      examples: sql`values(examples)`,
    },
  });
  await db.insert(lessonExercises).values(exerciseRows).onDuplicateKeyUpdate({
    set: {
      sectionId: sql`values(section_id)`,
      position: sql`values(position)`,
      prompt: sql`values(prompt)`,
      expectedAnswer: sql`values(expected_answer)`,
    },
  });
  await db.insert(lessonObjectives).values(objectiveRows).onDuplicateKeyUpdate({
    set: { position: sql`values(position)`, description: sql`values(description)` },
  });
  await db.insert(lessonCurriculumMap).values(legacyMapRows).onDuplicateKeyUpdate({ set: { id: sql`id` } });
  await db.insert(lessonCurriculumMappings).values(fullMapRows).onDuplicateKeyUpdate({
    set: {
      strandId: sql`values(strand_id)`,
      sourceReference: sql`values(source_reference)`,
    },
  });

  const quizRows = LESSON_SEEDS.map((lesson, index) => ({
    id: lesson.quiz.id,
    curriculumSubjectId: curriculumSubject.id,
    code: lesson.quiz.id,
    title: lesson.quiz.title,
    description: `Check what you learned in ${lesson.title}.`,
    difficulty: 3,
    timeLimitSeconds: null,
    passingScore: 60,
    isPublished: true,
    sortOrder: 400 + index,
    minAge: 12,
    maxAge: 15,
    xpReward: 35,
    assessmentMode: "quiz",
    topic: null,
    shuffleQuestions: false,
    shuffleOptions: false,
    maxAttempts: 0,
    cooldownMinutes: 0,
  }));
  await db.insert(quizzes).values(quizRows).onDuplicateKeyUpdate({
    set: {
      title: sql`values(title)`,
      description: sql`values(description)`,
      isPublished: sql`values(is_published)`,
      minAge: sql`values(min_age)`,
      maxAge: sql`values(max_age)`,
      xpReward: sql`values(xp_reward)`,
      passingScore: sql`values(passing_score)`,
    },
  });

  const questionRows = LESSON_SEEDS.flatMap((lesson) =>
    lesson.quiz.questions.map((question, index) => ({
      id: `q-${lesson.id.slice(2)}-${index + 1}`,
      quizId: lesson.quiz.id,
      position: index + 1,
      prompt: question.prompt,
      explanation: question.explanation,
      questionType: "mcq",
      marks: 1,
    })),
  );
  await db.insert(questions).values(questionRows).onDuplicateKeyUpdate({
    set: {
      position: sql`values(position)`,
      prompt: sql`values(prompt)`,
      explanation: sql`values(explanation)`,
    },
  });

  const optionRows = LESSON_SEEDS.flatMap((lesson) =>
    lesson.quiz.questions.flatMap((question, questionIndex) =>
      question.options.map((content, optionIndex) => ({
        id: `o-${lesson.id.slice(2)}-${questionIndex + 1}-${optionIndex + 1}`,
        questionId: `q-${lesson.id.slice(2)}-${questionIndex + 1}`,
        position: optionIndex + 1,
        content,
        isCorrect: optionIndex === question.correctIndex,
      })),
    ),
  );
  await db.insert(questionOptions).values(optionRows).onDuplicateKeyUpdate({
    set: {
      position: sql`values(position)`,
      content: sql`values(content)`,
      isCorrect: sql`values(is_correct)`,
    },
  });

  return { seeded: true, lessons: LESSON_SEEDS.length, quizzes: LESSON_SEEDS.length };
}

/** Used by tests and the coverage check to confirm the pilot is present. */
export const JHS_RME_LESSON_IDS = LESSON_SEEDS.map((lesson) => lesson.id);
export const JHS_RME_QUIZ_IDS = LESSON_SEEDS.map((lesson) => lesson.quiz.id);
