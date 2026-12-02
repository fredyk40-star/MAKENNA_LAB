import type { AgeGroup } from "@/lib/parent/age";

/**
 * Presentation rules keyed by the age-group code stored on the child record.
 * Learning content itself always comes from the database.
 */
export type Personalization = {
  label: string;
  tagline: string;
  instructions: string;
  buttonSize: string;
  cardAccent: string;
  focus: string[];
};

const PERSONALIZATION: Record<string, Personalization> = {
  kg1: {
    label: "Little Explorer",
    tagline: "Tap, listen and try again — learning is play!",
    instructions: "Choose a big picture card, listen, then tap what you heard.",
    buttonSize: "min-h-18 text-base sm:min-h-20 sm:text-lg",
    cardAccent: "border-emerald-300/30 bg-emerald-300/10 text-emerald-100",
    focus: ["Letters", "Numbers", "Colours", "Sounds"],
  },
  kg2: {
    label: "Young Discoverer",
    tagline: "Build words, count further and share what you know.",
    instructions: "Follow the steps, check your answer and try another challenge.",
    buttonSize: "min-h-16 text-base sm:min-h-18 sm:text-lg",
    cardAccent: "border-sky-300/30 bg-sky-300/10 text-sky-100",
    focus: ["Phonics", "Number sense", "Stories", "Our world"],
  },
  little_explorers: {
    label: "Playful first steps",
    tagline: "Big choices, bright ideas, tiny discoveries.",
    instructions: "Tap a big button, listen, and try again. Learning is play!",
    buttonSize: "min-h-16 text-base sm:min-h-18 sm:text-lg",
    cardAccent: "border-amber-300/30 bg-amber-300/10 text-amber-100",
    focus: ["Phonics", "Numbers", "Picture learning"],
  },
  young_discoverers: {
    label: "Curious builder",
    tagline: "Read, solve, explore and make connections.",
    instructions: "Work through each activity and check your answers as you go.",
    buttonSize: "min-h-12 text-sm",
    cardAccent: "border-sky-300/30 bg-sky-300/10 text-sky-100",
    focus: ["Reading", "Mathematics", "Science", "General knowledge"],
  },
  future_innovators: {
    label: "Independent creator",
    tagline: "Tackle bigger problems and build real skills.",
    instructions: "Use the explanations, attempt the quiz, and track your mastery.",
    buttonSize: "min-h-11 text-sm",
    cardAccent: "border-emerald-300/30 bg-emerald-300/10 text-emerald-100",
    focus: ["Advanced maths", "Science", "Programming", "Financial literacy", "Critical thinking"],
  },
  custom_learner: {
    label: "Personal learning path",
    tagline: "Your administrator has enabled a custom eligibility range.",
    instructions: "Follow the activities prepared for your learning profile.",
    buttonSize: "min-h-12 text-sm",
    cardAccent: "border-emerald-300/30 bg-emerald-300/10 text-emerald-100",
    focus: ["Personalised activities"],
  },
};

export function personalize(ageGroup: AgeGroup): Personalization {
  return PERSONALIZATION[ageGroup.code] ?? PERSONALIZATION.custom_learner;
}
