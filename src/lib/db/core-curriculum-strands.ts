export const CORE_CURRICULUM_STRAND_SOURCE =
  "MAKENNA LAB internal curriculum taxonomy. Not an official NaCCA/GES strand.";

const SUBJECT_ID_KEYS: Record<string, string> = {
  mathematics: "math",
  "science-stem": "sci",
  "language-literacy": "lang",
  "creative-arts": "art",
  "music-rhythm": "music",
  "social-studies": "social",
};

export const CORE_CURRICULUM_STRANDS = [
  {
    subjectCode: "mathematics",
    strands: [
      { code: "numbers-operations", name: "Numbers and Operations", description: "Number sense, counting, operations and mathematical fluency." },
      { code: "patterns-relationships", name: "Patterns and Relationships", description: "Patterns, relationships, sequences and early algebraic thinking." },
      { code: "geometry-measurement", name: "Geometry and Measurement", description: "Shapes, space, measurement and everyday quantities." },
      { code: "problem-solving", name: "Mathematical Problem Solving", description: "Reasoning and applying mathematics to practical problems." },
    ],
  },
  {
    subjectCode: "science-stem",
    strands: [
      { code: "scientific-inquiry", name: "Scientific Inquiry", description: "Observation, questions, investigation and evidence-based thinking." },
      { code: "living-things", name: "Living Things", description: "Plants, animals, people and the relationships among living things." },
      { code: "matter-materials", name: "Matter and Materials", description: "Properties, uses and changes of common materials." },
      { code: "earth-technology", name: "Earth, Environment and Technology", description: "Earth systems, care for the environment and useful technologies." },
    ],
  },
  {
    subjectCode: "language-literacy",
    strands: [
      { code: "oral-language-phonics", name: "Oral Language and Phonics", description: "Listening, speaking, sounds and foundational phonics." },
      { code: "reading-comprehension", name: "Reading and Comprehension", description: "Reading fluency, understanding and responding to texts." },
      { code: "writing", name: "Writing", description: "Handwriting, spelling and expressing ideas in writing." },
      { code: "vocabulary-communication", name: "Vocabulary and Communication", description: "Word knowledge and clear communication for different purposes." },
    ],
  },
  {
    subjectCode: "creative-arts",
    strands: [
      { code: "visual-arts", name: "Visual Arts", description: "Drawing, colour, shape and visual expression." },
      { code: "design-making", name: "Design and Making", description: "Planning, constructing and improving creative work." },
      { code: "drama-movement", name: "Drama and Movement", description: "Storytelling, role-play, movement and performance." },
      { code: "creative-expression", name: "Creative Expression", description: "Exploring ideas, materials and personal expression through art." },
    ],
  },
  {
    subjectCode: "music-rhythm",
    strands: [
      { code: "rhythm-beat", name: "Rhythm and Beat", description: "Steady beat, rhythm patterns and movement." },
      { code: "singing-listening", name: "Singing and Listening", description: "Vocal expression and attentive listening to music." },
      { code: "instruments-sound", name: "Instruments and Sound", description: "Sound qualities and making music with instruments." },
      { code: "music-making", name: "Music Making", description: "Creating, performing and sharing musical ideas." },
    ],
  },
  {
    subjectCode: "social-studies",
    strands: [
      { code: "community-citizenship", name: "Community and Citizenship", description: "Belonging, responsibilities and participation in communities." },
      { code: "ghanaian-history-culture", name: "Ghanaian History and Culture", description: "People, heritage, traditions and Ghana's past and present." },
      { code: "maps-environment", name: "Maps and Environment", description: "Places, maps and the natural and built environment." },
      { code: "people-work", name: "People and Work", description: "How people meet needs, work together and contribute to society." },
    ],
  },
] as const;

export function buildCoreCurriculumStrandRows() {
  return CORE_CURRICULUM_STRANDS.flatMap(({ subjectCode, strands }) =>
    strands.map((strand, index) => ({
      id: `strand-core-${SUBJECT_ID_KEYS[subjectCode]}-${index + 1}`,
      curriculumSubjectId: `curriculum-subject-${subjectCode}`,
      code: strand.code,
      name: strand.name,
      description: strand.description,
      sourceReference: CORE_CURRICULUM_STRAND_SOURCE,
      sourceUrl: null,
    })),
  );
}
