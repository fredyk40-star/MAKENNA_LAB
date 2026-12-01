export const GHANAIAN_LANGUAGE_CODES = ["twi", "ga", "ewe", "dag"] as const;

export type GhanaianLanguageCode = (typeof GHANAIAN_LANGUAGE_CODES)[number];

type Phrase = {
  id: string;
  english: string;
  local: string;
};

export const GHANAIAN_LANGUAGE_PHRASES: Record<GhanaianLanguageCode, readonly Phrase[]> = {
  twi: [
    { id: "morning", english: "Good morning", local: "Maakye" },
    { id: "thanks", english: "Thank you", local: "Medaase" },
  ],
  ga: [
    { id: "morning", english: "Good morning", local: "Ojekoo" },
    { id: "thanks", english: "Thank you", local: "Oyiwaladɔŋŋ" },
  ],
  ewe: [
    { id: "morning", english: "Good morning", local: "Ŋdi" },
    { id: "thanks", english: "Thank you", local: "Akpe" },
  ],
  dag: [
    { id: "morning", english: "Good morning", local: "Dasiba" },
    { id: "thanks", english: "Thank you", local: "M payiya" },
  ],
};

export const ADINKRA_STORIES = [
  {
    name: "Sankofa",
    reminder: "🐦",
    title: "Learn from the past",
    meaning: "Sankofa teaches that it is good to look back, learn, and use that wisdom to move forward.",
    question: "What is something you learned yesterday?",
  },
  {
    name: "Dwennimmen",
    reminder: "🐏",
    title: "Strength with humility",
    meaning: "Dwennimmen means ram's horns. It reminds us to be strong while staying humble and ready to learn.",
    question: "How can you be strong and kind at the same time?",
  },
] as const;
