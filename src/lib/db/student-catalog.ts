import { inArray, sql } from "drizzle-orm";

import { kgBuildSpellSeedQuizzes } from "@/lib/kg/build-spell";
import { kgListenTapSeedQuizzes } from "@/lib/kg/listen-tap";
import { kgMatchSortSeedQuizzes } from "@/lib/kg/match-sort";
import { kgMiniQuizSeedQuizzes } from "@/lib/kg/mini-quiz";
import { engineForGameType } from "@/lib/games/catalog";
import { buildGamificationCatalog } from "@/lib/gamification/catalog";
import { buildCoreCurriculumStrandRows } from "@/lib/db/core-curriculum-strands";

import { db } from "./index";
import {
  ageGroups,
  aiModelConfigs,
  aiPrompts,
  aiTutorSettings,
  curricula,
  curriculumSubjects,
  dailyChallenges,
  educationLevels,
  games,
  lessonCurriculumMap,
  lessonSections,
  lessons,
  questionMatches,
  questionOptions,
  questions,
  quizzes,
  strands,
  subjects,
  subjectEducationLevels,
  achievements,
  badges,
  rewardRules,
} from "./schema";

/**
 * Idempotent MAKENNA LAB learning catalog. Everything a student sees as
 * learning content lives in these tables; the UI never substitutes sample
 * lessons or scores when the catalog is empty.
 */
const AGES = [
  { code: "little_explorers", name: "Little Explorers", min: 5, max: 7 },
  { code: "young_discoverers", name: "Young Discoverers", min: 8, max: 11 },
  { code: "future_innovators", name: "Future Innovators", min: 12, max: 15 },
] as const;

type AgeCode = (typeof AGES)[number]["code"];

/** Short, stable id fragments that stay within the 36-char id column. */
const AGE_KEY: Record<AgeCode, string> = {
  little_explorers: "little",
  young_discoverers: "young",
  future_innovators: "future",
};

const SUBJECT_KEY: Record<string, string> = {
  mathematics: "math",
  "science-stem": "sci",
  "language-literacy": "lang",
  "creative-arts": "art",
  "music-rhythm": "music",
  "social-studies": "social",
};

const lessonId = (subject: string, age: AgeCode) => `l-${SUBJECT_KEY[subject]}-${AGE_KEY[age]}`;
const sectionId = (subject: string, age: AgeCode, position: number) => `s-${SUBJECT_KEY[subject]}-${AGE_KEY[age]}-${position}`;
const quizId = (subject: string, age: AgeCode) => `qz-${SUBJECT_KEY[subject]}-${AGE_KEY[age]}`;
const questionId = (subject: string, age: AgeCode, position: number) => `q-${SUBJECT_KEY[subject]}-${AGE_KEY[age]}-${position}`;
const optionId = (subject: string, age: AgeCode, question: number, option: number) =>
  `o-${SUBJECT_KEY[subject]}-${AGE_KEY[age]}-${question}${option}`;

const SUBJECTS = [
  {
    code: "mathematics", name: "Mathematics", icon: "Sigma", color: "violet",
    description: "Numbers, patterns, problem solving and mathematical reasoning.",
  },
  {
    code: "science-stem", name: "Science & STEM", icon: "FlaskConical", color: "cyan",
    description: "Explore the natural world, technology and scientific thinking.",
  },
  {
    code: "language-literacy", name: "Language & Literacy", icon: "BookOpen", color: "amber",
    description: "Phonics, reading, writing and confident communication.",
  },
  {
    code: "creative-arts", name: "Creative Arts", icon: "Palette", color: "rose",
    description: "Colour, shape, design, drama and creative expression.",
  },
  {
    code: "music-rhythm", name: "Music & Rhythm", icon: "Music", color: "emerald",
    description: "Beat, melody, listening and music-making activities.",
  },
  {
    code: "social-studies", name: "Social Studies", icon: "Globe2", color: "sky",
    description: "Communities, maps, history, citizenship and the wider world.",
  },
] as const;

type LessonSeed = {
  subject: string;
  age: AgeCode;
  title: string;
  description: string;
  discover: string;
  practise: string;
  question: string;
  answer: string;
  wrong: [string, string, string];
  principle: string;
  nextStep: string;
};

const LESSONS: LessonSeed[] = [
  {
    subject: "mathematics", age: "little_explorers", title: "Number Friends 1–10",
    description: "Count, recognise and compare numbers using pictures and play.",
    discover: "Look at the picture groups. Count each object slowly and say the number aloud.",
    practise: "Match each numeral to the group with the same number of objects.",
    question: "Which number comes after 6?", answer: "7", wrong: ["4", "9", "2"],
    principle: "Numbers have an order and each number is one more than the last.",
    nextStep: "Count ten objects around you and say the numbers in order.",
  },
  {
    subject: "science-stem", age: "little_explorers", title: "My Five Senses",
    description: "Use sight, hearing, smell, taste and touch to explore safely.",
    discover: "Scientists observe. Your five senses help you notice colours, sounds, smells, textures and tastes.",
    practise: "Choose one safe object and describe it using as many senses as you can.",
    question: "Which sense helps you notice a loud sound?", answer: "Hearing", wrong: ["Smell", "Touch", "Taste"],
    principle: "Each sense gives us different information about the world.",
    nextStep: "Find three objects and describe how they look and feel.",
  },
  {
    subject: "language-literacy", age: "little_explorers", title: "Sound Detectives: Phonics",
    description: "Hear, say and match beginning sounds in familiar words.",
    discover: "Words are made of sounds. The word sun begins with the /s/ sound.",
    practise: "Say each picture name aloud and listen for its first sound.",
    question: "Which word begins with the same sound as sun?", answer: "Sock", wrong: ["Moon", "Table", "Rain"],
    principle: "Listening for first sounds helps us read new words.",
    nextStep: "Find two things near you that begin with the same sound.",
  },
  {
    subject: "creative-arts", age: "little_explorers", title: "Colour and Shape Hunt",
    description: "Spot everyday colours and shapes and use them in a picture.",
    discover: "Artists use colour and shape. Circles, squares and triangles are all around us.",
    practise: "Draw a picture using one circle, one square and your favourite colour.",
    question: "Which shape is round with no corners?", answer: "Circle", wrong: ["Square", "Triangle", "Rectangle"],
    principle: "Shapes and colours can be combined to make pictures.",
    nextStep: "Find one example of each shape in your room.",
  },
  {
    subject: "music-rhythm", age: "little_explorers", title: "Beat and Rhythm Play",
    description: "Keep a steady beat and copy short rhythm patterns.",
    discover: "Music has a beat. A steady beat stays the same again and again.",
    practise: "Clap the pattern: clap, pause, clap, clap. Then make your own pattern.",
    question: "What is a steady beat?", answer: "A beat that stays the same", wrong: ["A very loud noise", "A song with no sound", "A fast colour"],
    principle: "Rhythm patterns are made from sounds and silences.",
    nextStep: "Tap your pattern on a table and ask someone to copy it.",
  },
  {
    subject: "social-studies", age: "little_explorers", title: "People in My Community",
    description: "Meet the people who help a community work well.",
    discover: "A community is a group of people who live, learn or work together.",
    practise: "Name three community helpers and explain what each one does.",
    question: "Who helps keep a community safe?", answer: "A police officer", wrong: ["A cloud", "A pencil", "A button"],
    principle: "Different people have different roles in a community.",
    nextStep: "Ask a family member about someone who helps your community.",
  },
  {
    subject: "mathematics", age: "young_discoverers", title: "Tables and Patterns",
    description: "Use multiplication tables to spot and explain number patterns.",
    discover: "Multiplication is repeated addition. The 4 times table adds 4 each time.",
    practise: "Complete the pattern 4, 8, 12, __, 20 and explain your answer.",
    question: "What is 4 × 5?", answer: "20", wrong: ["9", "15", "24"],
    principle: "Multiplication tables describe equal groups and patterns.",
    nextStep: "Write three multiples of 6 and describe the pattern.",
  },
  {
    subject: "science-stem", age: "young_discoverers", title: "Plants and Their Parts",
    description: "Identify roots, stems, leaves and flowers and explain their jobs.",
    discover: "Plants have parts that help them live. Roots take in water and leaves make food using sunlight.",
    practise: "Draw a plant and label four of its parts with their jobs.",
    question: "Which plant part takes in water?", answer: "Roots", wrong: ["Flower", "Leaf", "Seed"],
    principle: "Each plant part has a role in helping the plant survive.",
    nextStep: "Observe a plant and list the parts you can see.",
  },
  {
    subject: "language-literacy", age: "young_discoverers", title: "Reading for Meaning",
    description: "Find main ideas, sequence events and use evidence from a text.",
    discover: "Good readers ask questions, picture the scene and look for clues in the words.",
    practise: "Read a short paragraph and write the main idea in one sentence.",
    question: "What helps you find the main idea of a paragraph?", answer: "Look for what most sentences are about", wrong: ["Count the letters", "Skip every other word", "Only read the title"],
    principle: "Comprehension grows when we connect details to one central idea.",
    nextStep: "Retell a short story in three sentences.",
  },
  {
    subject: "creative-arts", age: "young_discoverers", title: "Story Building",
    description: "Plan a character, setting and problem for an original story.",
    discover: "Stories usually have a character, a setting, a problem and a solution.",
    practise: "Create a character who wants something and a problem that gets in the way.",
    question: "What is a story setting?", answer: "Where and when the story happens", wrong: ["The title only", "The last sentence", "The colour of the page"],
    principle: "Story elements work together to create a clear narrative.",
    nextStep: "Write the opening of your story with a strong setting.",
  },
  {
    subject: "music-rhythm", age: "young_discoverers", title: "Notes and Melodies",
    description: "Recognise high and low notes and build a short melody.",
    discover: "Pitch tells us how high or low a note sounds. A melody is a pattern of notes.",
    practise: "Sing three high notes and three low notes, then arrange them into a melody.",
    question: "What does pitch describe?", answer: "How high or low a note sounds", wrong: ["How loud a room is", "How fast you run", "How many colours you see"],
    principle: "Melodies are made by organising pitches over time.",
    nextStep: "Create a four-note melody and perform it twice.",
  },
  {
    subject: "social-studies", age: "young_discoverers", title: "Maps and Places",
    description: "Read symbols, directions and simple map scales.",
    discover: "Maps use symbols to stand for real places and features.",
    practise: "Draw a map from your desk to the door using at least three symbols.",
    question: "What does a map symbol usually represent?", answer: "A real place or feature", wrong: ["A secret code only", "A number sentence", "A type of music"],
    principle: "Maps help us describe and navigate places.",
    nextStep: "Give a friend directions using left, right, forward and back.",
  },
  {
    subject: "mathematics", age: "future_innovators", title: "Algebra, Budgeting and Percentages",
    description: "Solve equations, compare percentages and plan a simple budget.",
    discover: "Algebra uses symbols for unknown values. Percentages describe parts per hundred.",
    practise: "If a budget is 200 cedis and 25% is spent on transport, calculate the transport cost.",
    question: "Solve: 3x + 6 = 24. What is x?", answer: "6", wrong: ["4", "10", "18"],
    principle: "Algebraic reasoning helps model and solve real financial problems.",
    nextStep: "Create a weekly budget with at least four spending categories.",
  },
  {
    subject: "science-stem", age: "future_innovators", title: "Energy Systems and Critical Thinking",
    description: "Trace energy transfers and evaluate evidence in scientific claims.",
    discover: "Energy changes form but is not destroyed. Good scientific claims are supported by evidence.",
    practise: "Describe the energy transfers in a torch and identify one piece of evidence for your explanation.",
    question: "Which statement is a scientific claim with evidence?", answer: "The plant grew more in sunlight; we measured both groups.", wrong: ["It probably works", "Everyone says so", "I like this idea"],
    principle: "Critical thinking means testing ideas against observations and data.",
    nextStep: "Design a fair test for one question about energy use.",
  },
  {
    subject: "language-literacy", age: "future_innovators", title: "Evidence, Argument and Media Literacy",
    description: "Build an argument and judge the reliability of information.",
    discover: "A strong argument makes a claim, gives reasons and uses credible evidence.",
    practise: "Write one paragraph arguing for a school improvement using two reasons and one source.",
    question: "What makes a source more reliable?", answer: "It is accurate, current and supported by evidence", wrong: ["It is the first result shown", "It has the most colourful design", "It has no author"],
    principle: "Media literacy helps readers judge information before using it.",
    nextStep: "Compare two sources on the same topic and explain which is stronger.",
  },
  {
    subject: "creative-arts", age: "future_innovators", title: "Design Thinking and Prototypes",
    description: "Define a user need, generate ideas and test a simple prototype.",
    discover: "Design thinking moves from understanding people to testing ideas that solve a real need.",
    practise: "Sketch a prototype for a product that helps students organise their work.",
    question: "Why do designers test a prototype?", answer: "To learn what works before making the final version", wrong: ["To make it more expensive", "To avoid asking users", "To finish the project instantly"],
    principle: "Iteration improves designs through feedback and testing.",
    nextStep: "Ask one person to test your prototype and record their feedback.",
  },
  {
    subject: "music-rhythm", age: "future_innovators", title: "Sound, Code and Composition",
    description: "Use sequences and simple logic to create a short composition.",
    discover: "Composers use patterns, rules and repetition. Code can describe musical sequences.",
    practise: "Write a short sequence of notes and a rule that repeats or changes it.",
    question: "What is a loop in a music sequence?", answer: "A pattern that repeats", wrong: ["A single quiet note", "A broken instrument", "A type of drum"],
    principle: "Rules and patterns can generate creative work.",
    nextStep: "Compose eight beats using one repeated pattern and one variation.",
  },
  {
    subject: "social-studies", age: "future_innovators", title: "Economics, Governance and Global Issues",
    description: "Reason about scarcity, public decisions and interconnected world issues.",
    discover: "Economics studies how people use limited resources. Governance decides how communities make choices.",
    practise: "Choose a scarce school resource and propose a fair way to allocate it.",
    question: "What does scarcity mean?", answer: "Resources are limited compared with wants", wrong: ["Everything is free", "There are no choices", "Resources never run out"],
    principle: "Critical thinking about systems helps make fairer decisions.",
    nextStep: "Explain how one global issue affects your local community.",
  },
];

const GAMES = [
  { code: "phonics-match", age: "little_explorers", title: "Phonics Match", description: "Match picture sounds to their first letters.", reward: 12, type: "phonics" },
  { code: "number-hunt", age: "little_explorers", title: "Number Hunt", description: "Find and count hidden numbers in a bright scene.", reward: 12, type: "numbers" },
  { code: "picture-puzzle", age: "little_explorers", title: "Picture Puzzle", description: "Put colourful picture pieces in the right place.", reward: 15, type: "pictures" },
  { code: "reading-quest", age: "young_discoverers", title: "Reading Quest", description: "Answer clues by finding details in a short passage.", reward: 18, type: "reading" },
  { code: "maths-dash", age: "young_discoverers", title: "Maths Dash", description: "Solve quick number challenges before the timer ends.", reward: 20, type: "maths" },
  { code: "science-sorter", age: "young_discoverers", title: "Science Sorter", description: "Sort living and non-living things into the right groups.", reward: 20, type: "science" },
  { code: "algebra-sprint", age: "future_innovators", title: "Algebra Sprint", description: "Solve equations and explain each step.", reward: 25, type: "maths" },
  { code: "code-builder", age: "future_innovators", title: "Code Builder", description: "Arrange logic blocks to reach a target output.", reward: 28, type: "programming" },
  { code: "logic-arena", age: "future_innovators", title: "Logic Arena", description: "Use evidence and reasoning to solve tricky puzzles.", reward: 30, type: "critical-thinking" },
  { code: "rhyme-time", age: "little_explorers", title: "Rhyme Time", description: "Find the word that rhymes with each picture word.", reward: 12, type: "rhyme" },
  { code: "spell-star", age: "little_explorers", title: "Spell Star", description: "Pick the correct spelling for every word.", reward: 12, type: "spelling" },
  { code: "count-carnival", age: "little_explorers", title: "Count Carnival", description: "Count the pictures and choose the right number.", reward: 12, type: "counting" },
  { code: "sort-habitat", age: "little_explorers", title: "Habitat Sort", description: "Sort animals into water, land and air homes.", reward: 14, type: "habitats" },
  { code: "story-steps", age: "little_explorers", title: "Story Steps", description: "Put everyday steps into the correct order.", reward: 14, type: "story-order" },
  { code: "opposite-arena", age: "young_discoverers", title: "Opposite Arena", description: "Match each word with its opposite.", reward: 16, type: "opposites" },
  { code: "read-detectives", age: "young_discoverers", title: "Reading Detectives", description: "Read a short passage and find the evidence.", reward: 18, type: "comprehension" },
  { code: "fraction-fun", age: "young_discoverers", title: "Fraction Fun", description: "Work out fractions of whole numbers.", reward: 18, type: "fractions" },
  { code: "market-change", age: "young_discoverers", title: "Market Change", description: "Calculate the change from a shopping trip.", reward: 18, type: "money" },
  { code: "number-line-dash", age: "young_discoverers", title: "Number Line Dash", description: "Find the missing number in each sequence.", reward: 16, type: "number-line" },
  { code: "living-sort", age: "young_discoverers", title: "Living or Not?", description: "Sort things into living and non-living groups.", reward: 18, type: "living-nonliving" },
  { code: "science-truefalse", age: "young_discoverers", title: "Science True or False", description: "Judge science statements and learn the facts.", reward: 18, type: "science-true-false" },
  { code: "odd-one-out", age: "young_discoverers", title: "Odd One Out", description: "Spot the item that does not belong in each group.", reward: 20, type: "odd-one-out" },
  { code: "analogy-quest", age: "young_discoverers", title: "Analogy Quest", description: "Complete each word analogy using the same relationship.", reward: 20, type: "analogy" },
  { code: "spelling-pro", age: "future_innovators", title: "Spelling Pro", description: "Choose the correct spelling of tricky words.", reward: 22, type: "spelling" },
  { code: "comprehension-pro", age: "future_innovators", title: "Comprehension Pro", description: "Read closely and answer inference questions.", reward: 24, type: "comprehension" },
  { code: "science-claims", age: "future_innovators", title: "Science Claims", description: "Evaluate science statements and explain your reasoning.", reward: 24, type: "science-true-false" },
  { code: "logic-analogy", age: "future_innovators", title: "Logic Analogy", description: "Solve advanced analogies across school subjects.", reward: 26, type: "analogy" },
  { code: "code-sequence", age: "future_innovators", title: "Code Sequence", description: "Arrange programming steps into a working sequence.", reward: 26, type: "command-sequence" },
  { code: "bug-hunter", age: "future_innovators", title: "Bug Hunter", description: "Read short programs and find the faulty line.", reward: 28, type: "bug-hunt" },
  { code: "boolean-builder", age: "future_innovators", title: "Boolean Builder", description: "Evaluate AND, OR and NOT logic expressions.", reward: 24, type: "boolean-logic" },
] as const;

const ACHIEVEMENTS = [
  { code: "first-steps", title: "First Steps", description: "Complete your first learning activity.", icon: "Sparkles", min: 5, max: 15 },
  { code: "lesson-explorer", title: "Lesson Explorer", description: "Finish three lessons.", icon: "BookOpen", min: 5, max: 15 },
  { code: "quiz-ace", title: "Quiz Ace", description: "Pass your first quiz.", icon: "Target", min: 5, max: 15 },
  { code: "game-starter", title: "Game Starter", description: "Play your first learning game.", icon: "Gamepad2", min: 5, max: 15 },
  { code: "perfect-score", title: "Perfect Score", description: "Score 100% on a quiz.", icon: "Trophy", min: 8, max: 15 },
  { code: "star-collector", title: "Star Collector", description: "Earn five stars.", icon: "Star", min: 12, max: 15 },
] as const;

type ShowcaseQuestion = {
  type: "mcq" | "true_false" | "fill_blank" | "matching" | "short_answer";
  prompt: string;
  explanation: string;
  options?: Array<{ content: string; correct?: boolean }>;
  matches?: Array<[string, string]>;
};

const SHOWCASE_ASSESSMENTS: Array<{
  age: AgeCode;
  subject: string;
  code: string;
  title: string;
  topic: string;
  timeLimitSeconds: number;
  questions: ShowcaseQuestion[];
}> = [
  {
    age: "little_explorers",
    subject: "mathematics",
    code: "number-skills-check",
    title: "Number Skills Check",
    topic: "Numbers and patterns",
    timeLimitSeconds: 180,
    questions: [
      { type: "mcq", prompt: "Which number comes after 6?", explanation: "Counting up one from 6 gives 7.", options: [{ content: "7", correct: true }, { content: "4" }, { content: "9" }] },
      { type: "true_false", prompt: "A triangle has three sides.", explanation: "A triangle always has three straight sides.", options: [{ content: "True", correct: true }, { content: "False" }] },
      { type: "fill_blank", prompt: "Two plus two equals ____.", explanation: "2 + 2 makes 4.", options: [{ content: "4", correct: true }] },
      { type: "matching", prompt: "Match each shape to its description.", explanation: "A circle is round and a square has four equal sides.", matches: [["Circle", "Round shape"], ["Square", "Four equal sides"]] },
    ],
  },
  {
    age: "young_discoverers",
    subject: "mathematics",
    code: "maths-mixed-review",
    title: "Maths Mixed Review",
    topic: "Fractions and measures",
    timeLimitSeconds: 240,
    questions: [
      { type: "mcq", prompt: "What is half of 12?", explanation: "12 divided into 2 equal groups gives 6.", options: [{ content: "6", correct: true }, { content: "4" }, { content: "10" }] },
      { type: "true_false", prompt: "One half is the same as two quarters.", explanation: "Two quarters make one whole half.", options: [{ content: "True", correct: true }, { content: "False" }] },
      { type: "fill_blank", prompt: "7 × 3 = ____", explanation: "Seven groups of three make 21.", options: [{ content: "21", correct: true }] },
      { type: "matching", prompt: "Match the unit to what it measures.", explanation: "Centimetres measure length and litres measure volume.", matches: [["cm", "Length"], ["litre", "Volume"]] },
      { type: "short_answer", prompt: "Name the shape with three sides.", explanation: "A triangle has three straight sides.", options: [{ content: "triangle", correct: true }] },
    ],
  },
  {
    age: "future_innovators",
    subject: "science-stem",
    code: "science-logic-assessment",
    title: "Science and Logic Assessment",
    topic: "Scientific reasoning",
    timeLimitSeconds: 300,
    questions: [
      { type: "mcq", prompt: "What is the chemical symbol for water?", explanation: "Water is made of two hydrogen atoms and one oxygen atom.", options: [{ content: "H2O", correct: true }, { content: "CO2" }, { content: "O2" }] },
      { type: "true_false", prompt: "A hypothesis must be testable.", explanation: "A scientific hypothesis can be checked with evidence.", options: [{ content: "True", correct: true }, { content: "False" }] },
      { type: "fill_blank", prompt: "If 3x = 18, x = ____", explanation: "Divide both sides by three.", options: [{ content: "6", correct: true }] },
      { type: "matching", prompt: "Match each term to its meaning.", explanation: "These are core scientific reasoning terms.", matches: [["Variable", "A value that can change"], ["Evidence", "Data that supports a claim"]] },
      { type: "short_answer", prompt: "Which process turns light into chemical energy in plants?", explanation: "Photosynthesis uses light energy to make glucose.", options: [{ content: "photosynthesis", correct: true }] },
    ],
  },
];

const BADGES = [
  {
    code: "quick-learner",
    title: "Quick Learner",
    description: "Finish your first lesson.",
    icon: "BookOpen",
    type: "lesson_count",
    threshold: 1,
    rewardXp: 5,
    rewardStars: 0,
    min: 5,
    max: 15,
  },
  {
    code: "curious-mind",
    title: "Curious Mind",
    description: "Complete three lessons.",
    icon: "Sparkles",
    type: "lesson_count",
    threshold: 3,
    rewardXp: 10,
    rewardStars: 1,
    min: 5,
    max: 15,
  },
  {
    code: "quiz-champion",
    title: "Quiz Champion",
    description: "Complete three quizzes or assessments.",
    icon: "Target",
    type: "quiz_count",
    threshold: 3,
    rewardXp: 15,
    rewardStars: 1,
    min: 8,
    max: 15,
  },
  {
    code: "game-explorer",
    title: "Game Explorer",
    description: "Play three learning games.",
    icon: "Gamepad2",
    type: "game_count",
    threshold: 3,
    rewardXp: 10,
    rewardStars: 0,
    min: 5,
    max: 15,
  },
  {
    code: "strength-in-routine",
    title: "Daily Discoverer",
    description: "Keep a three-day learning streak.",
    icon: "Flame",
    type: "streak",
    threshold: 3,
    rewardXp: 20,
    rewardStars: 1,
    min: 5,
    max: 15,
  },
  {
    code: "perfect-thinker",
    title: "Perfect Thinker",
    description: "Score full marks on an assessment.",
    icon: "Trophy",
    type: "perfect_score",
    threshold: 1,
    rewardXp: 15,
    rewardStars: 1,
    min: 8,
    max: 15,
  },
] as const;

const CHALLENGES = [
  { code: "lesson-a-day-little", age: "little_explorers", title: "Explore one lesson", type: "lesson", rewardXp: 15, rewardStars: 1 },
  { code: "quiz-a-day-little", age: "little_explorers", title: "Try one quiz", type: "quiz", rewardXp: 15, rewardStars: 1 },
  { code: "game-a-day-little", age: "little_explorers", title: "Play one game", type: "game", rewardXp: 12, rewardStars: 1 },
  { code: "lesson-a-day-young", age: "young_discoverers", title: "Finish one lesson", type: "lesson", rewardXp: 20, rewardStars: 1 },
  { code: "quiz-a-day-young", age: "young_discoverers", title: "Pass one quiz", type: "quiz", rewardXp: 22, rewardStars: 1 },
  { code: "game-a-day-young", age: "young_discoverers", title: "Play one game", type: "game", rewardXp: 18, rewardStars: 1 },
  { code: "lesson-a-day-future", age: "future_innovators", title: "Master one lesson", type: "lesson", rewardXp: 25, rewardStars: 2 },
  { code: "quiz-a-day-future", age: "future_innovators", title: "Pass one quiz", type: "quiz", rewardXp: 30, rewardStars: 2 },
  { code: "game-a-day-future", age: "future_innovators", title: "Play one game", type: "game", rewardXp: 25, rewardStars: 2 },
] as const;

const upsert = (set: Record<string, unknown> = {}) => ({
  set: { id: sql`id`, ...set },
});

export async function seedStudentCatalog(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(ageGroups).values(AGES.map((age) => ({
      id: `age-group-${age.code}`, code: age.code, name: age.name, minAge: age.min, maxAge: age.max,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(curricula).values({
      id: "curriculum-makenna-core",
      code: "makenna-core",
      name: "MAKENNA LAB Core Curriculum",
      framework: "makenna_core",
      version: "1.0",
      status: "published",
      description: "Age-personalised foundational learning activities for the MAKENNA LAB student portal.",
      sourceReference: "Internal MAKENNA LAB learning catalog. Not an official NaCCA/GES curriculum document.",
    }).onDuplicateKeyUpdate({
      set: {
        id: sql`id`,
        framework: sql`values(framework)`,
        version: sql`values(version)`,
        status: sql`values(status)`,
        sourceReference: sql`values(source_reference)`,
      },
    });

    await tx.insert(subjects).values(SUBJECTS.map((subject, index) => ({
      id: `subject-${subject.code}`,
      curriculumId: "curriculum-makenna-core",
      code: subject.code,
      name: subject.name,
      description: subject.description,
      displayOrder: index + 1,
      iconName: subject.icon,
      color: subject.color,
      isActive: true,
      minAge: 5,
      maxAge: 15,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(curriculumSubjects).values(SUBJECTS.map((subject) => ({
      id: `curriculum-subject-${subject.code}`,
      curriculumId: "curriculum-makenna-core",
      subjectId: `subject-${subject.code}`,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(strands).values(buildCoreCurriculumStrandRows())
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(lessons).values(LESSONS.map((lesson, index) => ({
      id: lessonId(lesson.subject, lesson.age),
      subjectId: `subject-${lesson.subject}`,
      code: `${lesson.subject}-${lesson.age}`,
      title: lesson.title,
      description: lesson.description,
      difficulty: lesson.age === "little_explorers" ? 1 : lesson.age === "young_discoverers" ? 2 : 3,
      estimatedMinutes: lesson.age === "little_explorers" ? 10 : 15,
      isPublished: true,
      status: "published",
      sortOrder: index + 1,
      minAge: AGES.find((age) => age.code === lesson.age)!.min,
      maxAge: AGES.find((age) => age.code === lesson.age)!.max,
      xpReward: lesson.age === "little_explorers" ? 20 : lesson.age === "young_discoverers" ? 25 : 35,
    }))).onDuplicateKeyUpdate({
      set: { id: sql`id`, status: sql`values(status)`, isPublished: sql`values(is_published)` },
    });

    await tx.insert(lessonCurriculumMap).values(LESSONS.map((lesson) => ({
      id: `lcm-${SUBJECT_KEY[lesson.subject]}-${AGE_KEY[lesson.age]}`,
      lessonId: lessonId(lesson.subject, lesson.age),
      curriculumSubjectId: `curriculum-subject-${lesson.subject}`,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    const sectionRows = LESSONS.flatMap((lesson) => {
      const lid = lessonId(lesson.subject, lesson.age);
      return [
        { id: sectionId(lesson.subject, lesson.age, 1), lessonId: lid, position: 1, title: "Discover", content: lesson.discover },
        { id: sectionId(lesson.subject, lesson.age, 2), lessonId: lid, position: 2, title: "Practise", content: lesson.practise },
      ];
    });
    await tx.insert(lessonSections).values(sectionRows).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    const kgListenTapRows = kgListenTapSeedQuizzes();
    const kgSubjectByArea: Record<string, string> = {
      "language-literacy": "language-literacy",
      mathematics: "mathematics",
      "our-world": "science-stem",
      "environmental-social": "science-stem",
      "creative-arts": "creative-arts",
    };
    const kgMatchRows = kgMatchSortSeedQuizzes();
    const kgBuildSpellRows = kgBuildSpellSeedQuizzes();
    const kgMiniQuizRows = kgMiniQuizSeedQuizzes();
    const kgQuizRows = [
      ...kgListenTapRows.map((activity, index) => ({
        id: activity.id,
        curriculumSubjectId: `curriculum-subject-${kgSubjectByArea[activity.areaId] ?? "language-literacy"}`,
        code: activity.code,
        title: activity.title,
        description: "Listen to the prompt and tap the card you heard.",
        difficulty: 1,
        timeLimitSeconds: null,
        passingScore: 60,
        isPublished: true,
        sortOrder: 200 + index,
        minAge: activity.minAge,
        maxAge: activity.maxAge,
        xpReward: 10,
        assessmentMode: "practice",
        topic: activity.topic,
        shuffleQuestions: false,
        shuffleOptions: false,
        maxAttempts: 0,
        cooldownMinutes: 0,
      })),
      ...kgMatchRows.map((activity, index) => ({
        id: activity.id,
        curriculumSubjectId: `curriculum-subject-${kgSubjectByArea[activity.areaId] ?? "language-literacy"}`,
        code: activity.code,
        title: activity.title,
        description: "Match the pairs or sort each item into its group.",
        difficulty: 1,
        timeLimitSeconds: null,
        passingScore: 60,
        isPublished: true,
        sortOrder: 300 + index,
        minAge: activity.minAge,
        maxAge: activity.maxAge,
        xpReward: 10,
        assessmentMode: "practice",
        topic: activity.topic,
        shuffleQuestions: false,
        shuffleOptions: true,
        maxAttempts: 0,
        cooldownMinutes: 0,
      })),
      ...kgBuildSpellRows.map((activity, index) => ({
        id: activity.id,
        curriculumSubjectId: `curriculum-subject-${kgSubjectByArea[activity.areaId] ?? "language-literacy"}`,
        code: activity.code,
        title: activity.title,
        description: "Put the letter tiles in order to build each word.",
        difficulty: 1,
        timeLimitSeconds: null,
        passingScore: 60,
        isPublished: true,
        sortOrder: 400 + index,
        minAge: activity.minAge,
        maxAge: activity.maxAge,
        xpReward: 10,
        assessmentMode: "practice",
        topic: activity.topic,
        shuffleQuestions: false,
        shuffleOptions: true,
        maxAttempts: 0,
        cooldownMinutes: 0,
      })),
      ...kgMiniQuizRows.map((activity, index) => ({
        id: activity.id,
        curriculumSubjectId: `curriculum-subject-${kgSubjectByArea[activity.areaId] ?? "language-literacy"}`,
        code: activity.code,
        title: activity.title,
        description: "Answer three quick questions and collect your reward.",
        difficulty: 1,
        timeLimitSeconds: null,
        passingScore: 60,
        isPublished: true,
        sortOrder: 500 + index,
        minAge: activity.minAge,
        maxAge: activity.maxAge,
        xpReward: 15,
        assessmentMode: "practice",
        topic: activity.topic,
        shuffleQuestions: false,
        shuffleOptions: true,
        maxAttempts: 0,
        cooldownMinutes: 0,
      })),
    ];

    const showcaseQuizRows = SHOWCASE_ASSESSMENTS.map((assessment, index) => ({
      id: `sq-${assessment.code}`,
      curriculumSubjectId: `curriculum-subject-${assessment.subject}`,
      code: assessment.code,
      title: assessment.title,
      description: `Timed mixed-format assessment on ${assessment.topic}.`,
      difficulty: assessment.age === "little_explorers" ? 1 : assessment.age === "young_discoverers" ? 2 : 3,
      timeLimitSeconds: assessment.timeLimitSeconds,
      passingScore: 60,
      isPublished: true,
      sortOrder: 100 + index,
      minAge: AGES.find((age) => age.code === assessment.age)!.min,
      maxAge: AGES.find((age) => age.code === assessment.age)!.max,
      xpReward: 40,
      assessmentMode: "topic_assessment",
      topic: assessment.topic,
      shuffleQuestions: true,
      shuffleOptions: true,
      maxAttempts: 0,
      cooldownMinutes: 0,
    }));

    await tx.insert(quizzes).values([
      ...LESSONS.map((lesson, index) => ({
        id: quizId(lesson.subject, lesson.age),
        curriculumSubjectId: `curriculum-subject-${lesson.subject}`,
        code: `${lesson.subject}-${lesson.age}`,
        title: `${lesson.title} Quiz`,
        description: `Check what you learned in ${lesson.title}.`,
        difficulty: lesson.age === "little_explorers" ? 1 : lesson.age === "young_discoverers" ? 2 : 3,
        timeLimitSeconds: null,
        passingScore: 60,
        isPublished: true,
        sortOrder: index + 1,
        minAge: AGES.find((age) => age.code === lesson.age)!.min,
        maxAge: AGES.find((age) => age.code === lesson.age)!.max,
        xpReward: lesson.age === "little_explorers" ? 25 : lesson.age === "young_discoverers" ? 30 : 40,
        assessmentMode: "quiz",
        topic: null,
        shuffleQuestions: false,
        shuffleOptions: false,
        maxAttempts: 0,
        cooldownMinutes: 0,
      })),
      ...kgQuizRows,
      ...showcaseQuizRows,
    ]).onDuplicateKeyUpdate({ set: { id: sql`id`, assessmentMode: sql`values(assessment_mode)`, topic: sql`values(topic)` } });

    const questionRows = LESSONS.flatMap((lesson) => {
      return [
        { prompt: lesson.question, answer: lesson.answer, wrong: lesson.wrong, explanation: lesson.principle },
        { prompt: `Which statement about ${lesson.title} is true?`, answer: lesson.principle, wrong: ["It has no useful idea", "All answers are correct", "The topic cannot be practised"], explanation: lesson.discover },
        { prompt: `What is a good next step after ${lesson.title}?`, answer: lesson.nextStep, wrong: ["Stop learning forever", "Skip every activity", "Guess without thinking"], explanation: lesson.practise },
      ].map((item, index) => ({
        id: questionId(lesson.subject, lesson.age, index + 1),
        quizId: quizId(lesson.subject, lesson.age),
        position: index + 1,
        prompt: item.prompt,
        explanation: item.explanation,
      }));
    });
    await tx.insert(questions).values(questionRows).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    const optionRows = LESSONS.flatMap((lesson) => {
      const sets = [
        [lesson.answer, ...lesson.wrong],
        [lesson.principle, "It has no useful idea", "All answers are correct", "The topic cannot be practised"],
        [lesson.nextStep, "Stop learning forever", "Skip every activity", "Guess without thinking"],
      ];
      return sets.flatMap((options, questionIndex) =>
        options.map((content, optionIndex) => ({
          id: optionId(lesson.subject, lesson.age, questionIndex + 1, optionIndex + 1),
          questionId: questionId(lesson.subject, lesson.age, questionIndex + 1),
          position: optionIndex + 1,
          content,
          isCorrect: optionIndex === 0,
        })),
      );
    });
    await tx.insert(questionOptions).values(optionRows).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    const kgQuestions = [
      ...kgListenTapRows.flatMap((activity) =>
        activity.questions.map((question, index) => ({
          id: question.id,
          quizId: activity.id,
          position: index + 1,
          prompt: question.prompt,
          explanation: question.explanation,
          questionType: "mcq",
          marks: 1,
        })),
      ),
      ...kgMatchRows.flatMap((activity) =>
        activity.questions.map((question, index) => ({
          id: question.id,
          quizId: activity.id,
          position: index + 1,
          prompt: question.prompt,
          explanation: question.explanation,
          questionType: question.questionType,
          marks: question.marks,
        })),
      ),
      ...kgBuildSpellRows.flatMap((activity) =>
        activity.questions.map((question, index) => ({
          id: question.id,
          quizId: activity.id,
          position: index + 1,
          prompt: question.prompt,
          explanation: question.explanation,
          questionType: question.questionType,
          marks: question.marks,
        })),
      ),
      ...kgMiniQuizRows.flatMap((activity) =>
        activity.questions.map((question, index) => ({
          id: question.id,
          quizId: activity.id,
          position: index + 1,
          prompt: question.prompt,
          explanation: question.explanation,
          questionType: question.questionType,
          marks: question.marks,
        })),
      ),
    ];
    if (kgQuestions.length) {
      await tx.insert(questions).values(kgQuestions).onDuplicateKeyUpdate({
        set: {
          id: sql`id`,
          prompt: sql`values(prompt)`,
          explanation: sql`values(explanation)`,
          questionType: sql`values(question_type)`,
          marks: sql`values(marks)`,
        },
      });
    }

    const kgOptions = [
      ...kgListenTapRows.flatMap((activity) =>
        activity.questions.flatMap((question) =>
          question.options.map((option, index) => ({
            id: option.id,
            questionId: question.id,
            position: index + 1,
            content: option.content,
            isCorrect: option.isCorrect,
          })),
        ),
      ),
      ...kgMiniQuizRows.flatMap((activity) =>
        activity.questions.flatMap((question) =>
          question.options.map((option, index) => ({
            id: option.id,
            questionId: question.id,
            position: index + 1,
            content: option.content,
            isCorrect: option.isCorrect,
          })),
        ),
      ),
    ];
    if (kgOptions.length) {
      await tx.insert(questionOptions).values(kgOptions).onDuplicateKeyUpdate({
        set: {
          id: sql`id`,
          content: sql`values(content)`,
          isCorrect: sql`values(is_correct)`,
        },
      });
    }

    const showcaseQuestions = SHOWCASE_ASSESSMENTS.flatMap((assessment) =>
      assessment.questions.map((question, index) => ({
        id: `sq-${assessment.code}-q${index + 1}`,
        quizId: `sq-${assessment.code}`,
        position: index + 1,
        prompt: question.prompt,
        explanation: question.explanation,
        questionType: question.type,
        marks: 1,
      })),
    );
    await tx.insert(questions).values(showcaseQuestions).onDuplicateKeyUpdate({
      set: { id: sql`id`, questionType: sql`values(question_type)`, marks: sql`values(marks)` },
    });

    const showcaseOptions = SHOWCASE_ASSESSMENTS.flatMap((assessment) =>
      assessment.questions.flatMap((question, questionIndex) =>
        (question.options ?? []).map((option, optionIndex) => ({
          id: `sqo-${assessment.code}-q${questionIndex + 1}-o${optionIndex + 1}`,
          questionId: `sq-${assessment.code}-q${questionIndex + 1}`,
          position: optionIndex + 1,
          content: option.content,
          isCorrect: Boolean(option.correct),
        })),
      ),
    );
    if (showcaseOptions.length) {
      await tx.insert(questionOptions).values(showcaseOptions).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }

    const kgMatches = [...kgMatchRows, ...kgBuildSpellRows].flatMap((activity) =>
      activity.questions.flatMap((question) =>
        question.matches.map((match, matchIndex) => ({
          id: `${question.id}-m${matchIndex + 1}`,
          questionId: question.id,
          position: matchIndex + 1,
          promptText: match.promptText,
          answerText: match.answerText,
        })),
      ),
    );
    if (kgMatches.length) {
      await tx.insert(questionMatches).values(kgMatches).onDuplicateKeyUpdate({
        set: {
          id: sql`id`,
          promptText: sql`values(prompt_text)`,
          answerText: sql`values(answer_text)`,
        },
      });
    }

    const showcaseMatches = SHOWCASE_ASSESSMENTS.flatMap((assessment) =>
      assessment.questions.flatMap((question, questionIndex) =>
        (question.matches ?? []).map((match, matchIndex) => ({
          id: `sqm-${assessment.code}-q${questionIndex + 1}-m${matchIndex + 1}`,
          questionId: `sq-${assessment.code}-q${questionIndex + 1}`,
          position: matchIndex + 1,
          promptText: match[0],
          answerText: match[1],
        })),
      ),
    );
    if (showcaseMatches.length) {
      await tx.insert(questionMatches).values(showcaseMatches).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }

    await tx.insert(games).values(GAMES.map((game, index) => ({
      id: `game-${game.code}`,
      code: game.code,
      title: game.title,
      description: game.description,
      rewardXp: game.reward,
      gameType: game.type,
      minAge: AGES.find((age) => age.code === game.age)!.min,
      maxAge: AGES.find((age) => age.code === game.age)!.max,
      displayOrder: index + 1,
      isActive: true,
      instructions: `Play ${game.title}: the questions are created for you and graded on the server.`,
      config: { engine: engineForGameType(game.type), questionCount: 6 },
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(dailyChallenges).values(CHALLENGES.map((challenge) => ({
      id: `challenge-${challenge.code}`,
      code: challenge.code,
      ageGroupCode: challenge.age,
      title: challenge.title,
      description: `Complete one ${challenge.type} activity today to earn a reward.`,
      type: challenge.type,
      targetValue: 1,
      rewardXp: challenge.rewardXp,
      rewardStars: challenge.rewardStars,
      isActive: true,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(aiTutorSettings).values({
      id: "default",
      hourlyMessageLimit: 20,
      dailyMessageLimit: 80,
      dailyTokenLimit: 120000,
      maxHistoryMessages: 8,
      retentionDays: 30,
      maxConversationMessages: 100,
      moderationEnabled: true,
    }).onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx.insert(aiPrompts).values({
      id: "ai-prompt-student-tutor-v1",
      code: "student_tutor_v1",
      name: "Makenna AI Tutor",
      systemPrompt:
        "You are Makenna AI, a friendly educational robot tutor for MAKENNA LAB students. Use the supplied approved lesson extracts as the primary knowledge source, give hints before answers, admit when information is unavailable, and never invent curriculum facts. Keep answers age-appropriate and encouraging.",
      userPromptTemplate: "Intent: {{intent}}\n{{sources}}\n\nStudent question: {{message}}",
      version: 1,
      generatorKey: "student_tutor",
      category: "tutor",
      isActive: true,
    }).onDuplicateKeyUpdate(upsert({
      systemPrompt: sql`system_prompt`,
      userPromptTemplate: sql`user_prompt_template`,
      generatorKey: sql`generator_key`,
      category: sql`category`,
      isActive: sql`is_active`,
    }));

    const generationPrompts = [
      {
        id: "ai-prompt-lesson-generation-v1",
        code: "lesson_generation_v1",
        name: "Lesson generator",
        generatorKey: "lesson_generation",
        systemPrompt:
          "You are an expert Ghanaian curriculum lesson designer. Produce clear, accurate, age-appropriate draft lessons with Ghana-relevant examples. Never invent official curriculum codes or source references. Use only the supplied curriculum text for alignment.",
        userPromptTemplate:
          "Create a {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
      },
      {
        id: "ai-prompt-quiz-generation-v1",
        code: "quiz_generation_v1",
        name: "Quiz generator",
        generatorKey: "quiz_generation",
        systemPrompt:
          "You are an expert Ghanaian assessment designer. Write fair, marked questions with correct answers and short explanations. Include multiple choice, true/false, fill-in-the-blank, matching and short-answer questions. Never invent official curriculum codes.",
        userPromptTemplate:
          "Create a {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
      },
      {
        id: "ai-prompt-material-generation-v1",
        code: "material_generation_v1",
        name: "Learning material generator",
        generatorKey: "material_generation",
        systemPrompt:
          "You are an expert Ghanaian learning-resource designer. Produce a practical study pack with a summary, worksheets, revision notes, flashcards, vocabulary exercises and additional examples. Keep everything age-appropriate and accurate.",
        userPromptTemplate:
          "Create {{type}} for {{educationLevel}}, {{schoolClass}}, {{ageGroup}}. Subject: {{subject}}. Strand: {{strand}}. Sub-strand: {{subStrand}}. Curriculum indicator: {{indicatorText}}. Topic: {{topic}}. Difficulty: {{difficulty}}. Duration: {{duration}}. Additional notes: {{notes}}. {{outputInstructions}}",
      },
      {
        id: "ai-prompt-moderation-v1",
        code: "moderation_generation_v1",
        name: "Content moderation",
        generatorKey: "moderation_generation",
        systemPrompt:
          "You are a strict safety moderator for Ghanaian educational material. Check the content for hate, sexual content, unsafe instructions, self-harm, extremism, violence, abusive language and age-inappropriate material.",
        userPromptTemplate:
          "Review this draft JSON content and return safe, severity, categories and reasons. Factual Ghanaian curriculum content is allowed.\n\n{{content}}",
      },
      {
        id: "ai-prompt-student-tutor-mod-v1",
        code: "student_tutor_moderation_v1",
        name: "Student Tutor Moderation",
        generatorKey: "student_tutor_moderation",
        systemPrompt:
          "You moderate Makenna AI student chat. Block private contact details, hiding conversations from parents, sexual content, dangerous instructions, medical or psychological diagnosis, manipulation and off-topic unsafe requests. Allow normal age-appropriate educational questions about approved lessons.",
        userPromptTemplate: "{{content}}",
      },
    ];

    for (const prompt of generationPrompts) {
      await tx.insert(aiPrompts).values({
        ...prompt,
        version: 1,
        category: "generation",
        isActive: true,
      }).onDuplicateKeyUpdate({
        set: {
          systemPrompt: sql`system_prompt`,
          userPromptTemplate: sql`user_prompt_template`,
          generatorKey: sql`generator_key`,
          category: sql`category`,
          isActive: sql`is_active`,
        },
      });

    }

    await tx.insert(aiModelConfigs).values({
      id: "ai-model-student-tutor",
      provider: "gemini",
      modelName: "gemini-3.5-flash-lite",
      config: { temperature: 0.7, maxOutputTokens: 400 },
      isActive: true,
    }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
  });
  await seedGamificationCatalog();
}

export async function seedGamificationCatalog(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(curricula).values({
      id: "curriculum-makenna-core",
      code: "makenna-core",
      name: "MAKENNA LAB Core Curriculum",
      framework: "makenna_core",
      version: "1.0",
      status: "published",
      description: "Age-personalised foundational learning activities for the MAKENNA LAB student portal.",
      sourceReference: "Internal MAKENNA LAB learning catalog. Not an official NaCCA/GES curriculum document.",
    }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(subjects).values(SUBJECTS.map((subject, index) => ({
      id: `subject-${subject.code}`,
      curriculumId: "curriculum-makenna-core",
      code: subject.code,
      name: subject.name,
      description: subject.description,
      displayOrder: index + 1,
      iconName: subject.icon,
      color: subject.color,
      isActive: true,
      minAge: 5,
      maxAge: 15,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(curriculumSubjects).values(SUBJECTS.map((subject) => ({
      id: `curriculum-subject-${subject.code}`,
      curriculumId: "curriculum-makenna-core",
      subjectId: `subject-${subject.code}`,
    }))).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(strands).values(buildCoreCurriculumStrandRows())
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
    const levels = await tx.select({ id: educationLevels.id }).from(educationLevels);
    if (levels.length > 0) {
      await tx.insert(subjectEducationLevels).values(
        SUBJECTS.flatMap((subject) =>
          levels.map((level) => ({
            subjectId: `subject-${subject.code}`,
            educationLevelId: level.id,
            isAvailable: true,
          })),
        ),
      ).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }
  });

  const coreSubjects = await db
    .select({ id: subjects.id, code: subjects.code, name: subjects.name })
    .from(subjects)
    .where(inArray(subjects.id, SUBJECTS.map((subject) => `subject-${subject.code}`)));
  const byCode = new Map(coreSubjects.map((subject) => [subject.code, subject]));
  const subjectSeeds = SUBJECTS.flatMap((subject) => {
    const row = byCode.get(subject.code);
    return row ? [{ id: row.id, code: row.code, name: row.name }] : [];
  });
  if (subjectSeeds.length !== SUBJECTS.length) {
    throw new Error("Core subjects must be seeded before the gamification catalog.");
  }
  const generated = buildGamificationCatalog(
    subjectSeeds,
    AGES.map((age) => ({ code: age.code, name: age.name, minAge: age.min, maxAge: age.max })),
  );
  const seededBadges = [
    ...BADGES.map((badge, index) => ({
      id: `badge-${badge.code}`,
      code: badge.code,
      title: badge.title,
      description: badge.description,
      iconName: badge.icon,
      criteria: { type: badge.type, threshold: badge.threshold },
      rewardXp: badge.rewardXp,
      rewardStars: badge.rewardStars,
      minAge: badge.min,
      maxAge: badge.max,
      displayOrder: index + 1,
      isActive: true,
    })),
    ...generated.badges,
  ];
  const seededAchievements = [
    ...ACHIEVEMENTS.map((achievement, index) => ({
      id: `achievement-${achievement.code}`,
      code: achievement.code,
      title: achievement.title,
      description: achievement.description,
      iconName: achievement.icon,
      minAge: achievement.min,
      maxAge: achievement.max,
      displayOrder: index + 1,
      isActive: true,
    })),
    ...generated.achievements,
  ];

  await db.transaction(async (tx) => {
    await tx.insert(badges).values(seededBadges).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(achievements).values(seededAchievements).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    await tx.insert(rewardRules).values([...generated.rewardRules]).onDuplicateKeyUpdate({ set: { id: sql`id` } });
  });
}
