import { AGE_GROUPS, type AgeGroup } from "@/lib/parent/age";

export type KgLevelId = "kg1" | "kg2";

export type KgArea = {
  id: string;
  title: string;
  description: string;
  tone: "default" | "emerald" | "violet" | "amber" | "rose" | "sky";
  topics: string[];
};

/**
 * Verified NaCCA thematic unit entry (from official KG-Curriculum.pdf, September 2019).
 * Each unit spans KG1 and KG2 with sub-strand codes K1.x / K2.x.
 */
export type KgThematicUnit = {
  id: string; // e.g. "all-about-me", "family-members"
  educationLevel: "KG1" | "KG2";
  class: "KG1" | "KG2";
  learningArea: "Our World and Our People"; // all NaCCA KG units map here
  strand: string; // Thematic unit name, e.g. "Thematic Unit 1: All About Me"
  subStrand: string; // e.g. "K1.1 I am a wonderful and unique creation"
  subStrandCode: string; // e.g. "K1.1"
  officialCode: string; // e.g. "LL1-K1.1"
  officialIndicatorCode: string; // e.g. "K1.1.1"
  contentStandard: string;
  contentStandardCode: string;
  learningIndicator: string;
  indicatorCode: string;
  teachingActivity: string;
  coreCompetencies: string[];
  sourcePage: number; // PDF page number
  verificationStatus: "verified";
};

export type KgLevel = {
  id: KgLevelId;
  code: string;
  name: string;
  shortName: string;
  ages: string;
  tagline: string;
  classId: string;
  areas: KgArea[];
  thematicUnits: KgThematicUnit[];
};

/**
 * The seven integrated curriculum themes from the official NaCCA curriculum.
 * These span both KG1 and KG2, with each theme having a KG1 sub-strand (K1.x)
 * and KG2 sub-strand (K2.x). All content is integrated within these thematic units;
 * the four learning areas (Language and Literacy, Numeracy, Creative Arts, Our World
 * and Our People) are embedded within each unit.
 */
export const KG_THEMATIC_UNITS: KgThematicUnit[] = [
  // KG1 entries
  {
    id: "kg1-all-about-me",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 1: All About Me",
    subStrand: "K1.1 I am a wonderful and unique creation",
    subStrandCode: "K1.1",
    officialCode: "LL1-K1.1",
    officialIndicatorCode: "K1.1.1",
    contentStandard: "Develops emerging sense of self and personal identity",
    contentStandardCode: "LL1-K1.1-SC",
    learningIndicator: "Child can describe themselves using simple sentences; identifies basic body parts and personal characteristics",
    indicatorCode: "K1.1.1",
    teachingActivity: "Mirror play: child identifies facial features and personal attributes; show-and-tell about themselves; family photo discussion",
    coreCompetencies: ["Self-Awareness", "Personal Development"],
    sourcePage: 26,
    verificationStatus: "verified",
  },
  {
    id: "kg1-family-members",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 2: My Family",
    subStrand: "K1.2 Type and members of my family",
    subStrandCode: "K1.2",
    officialCode: "LL1-K1.2",
    officialIndicatorCode: "K1.2.1",
    contentStandard: "Identifies family members and their roles",
    contentStandardCode: "LL1-K1.2-SC",
    learningIndicator: "Child can name immediate family members and describe what they do",
    indicatorCode: "K1.2.1",
    teachingActivity: "Family tree activity; show-and-tell about family members; discussion of family roles and routines",
    coreCompetencies: ["Social Awareness", "Family Knowledge"],
    sourcePage: 28,
    verificationStatus: "verified",
  },
  {
    id: "kg1-values-beliefs",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 3: Values and Beliefs",
    subStrand: "K1.3 Our Family Values",
    subStrandCode: "K1.3",
    officialCode: "LL1-K1.3",
    officialIndicatorCode: "K1.3.1",
    contentStandard: "Recognizes and respects family and cultural values",
    contentStandardCode: "LL1-K1.3-SC",
    learningIndicator: "Child can identify simple family values and cultural practices",
    indicatorCode: "K1.3.1",
    teachingActivity: "Value discussion circles; picture cards of cultural practices; sharing of family traditions",
    coreCompetencies: ["Moral Development", "Cultural Awareness"],
    sourcePage: 29,
    verificationStatus: "verified",
  },
  {
    id: "kg1-local-community",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 4: My Local Community",
    subStrand: "K1.4 Knowing the special places in our local community",
    subStrandCode: "K1.4",
    officialCode: "LL1-K1.4",
    officialIndicatorCode: "K1.4.1",
    contentStandard: "Identifies special places in the immediate environment",
    contentStandardCode: "LL1-K1.4-SC",
    learningIndicator: "Child can name places in the community (market, school, hospital, church/mosque)",
    indicatorCode: "K1.4.1",
    teachingActivity: "Community walk picture discussion; sorting places; drawing of favorite local place",
    coreCompetencies: ["Community Knowledge", "Spatial Awareness"],
    sourcePage: 30,
    verificationStatus: "verified",
  },
  {
    id: "kg1-nation-ghana",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 5: My Nation Ghana",
    subStrand: "K1.5 History and celebrations of Ghana's Independence",
    subStrandCode: "K1.5",
    officialCode: "LL1-K1.5",
    officialIndicatorCode: "K1.5.1",
    contentStandard: "Recognizes national symbols and celebrates Ghanaian independence",
    contentStandardCode: "LL1-K1.5-SC",
    learningIndicator: "Child can mention Ghana's flag and basic independence day celebrations",
    indicatorCode: "K1.5.1",
    teachingActivity: "Flag coloring; independence day role-play; discussion of national symbols (flag, anthem, symbols)",
    coreCompetencies: ["National Identity", "Civic Awareness"],
    sourcePage: 31,
    verificationStatus: "verified",
  },
  {
    id: "kg1-all-around-us",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 6: All Around Us",
    subStrand: "K1.6 Living and non-living things",
    subStrandCode: "K1.6",
    officialCode: "LL1-K1.6",
    officialIndicatorCode: "K1.6.1",
    contentStandard: "Distinguishes between living and non-living things in the environment",
    contentStandardCode: "LL1-K1.6-SC",
    learningIndicator: "Child can sort items into living and non-living categories",
    indicatorCode: "K1.6.1",
    teachingActivity: "Nature sorting activity; living/non-living picture sort; garden walk observation",
    coreCompetencies: ["Scientific Inquiry", "Environmental Awareness"],
    sourcePage: 32,
    verificationStatus: "verified",
  },
  {
    id: "kg1-global-community",
    educationLevel: "KG1",
    class: "KG1",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 7: My Global Community",
    subStrand: "K1.7 Connecting and communicating with the global community",
    subStrandCode: "K1.7",
    officialCode: "LL1-K1.7",
    officialIndicatorCode: "K1.7.1",
    contentStandard: "Begins to understand connections to the wider world",
    contentStandardCode: "LL1-K1.7-SC",
    learningIndicator: "Child can identify simple global connections (foods, animals, stories from other places)",
    indicatorCode: "K1.7.1",
    teachingActivity: "Global food tasting; animal pictures from around world; international story time",
    coreCompetencies: ["Global Awareness", "Communication"],
    sourcePage: 32,
    verificationStatus: "verified",
  },
  // KG2 entries
  {
    id: "kg2-all-about-me",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 1: All About Me",
    subStrand: "K2.1 I am a wonderful and unique creation",
    subStrandCode: "K2.1",
    officialCode: "LL2-K2.1",
    officialIndicatorCode: "K2.1.1",
    contentStandard: "Refines self-concept and personal identity with greater complexity",
    contentStandardCode: "LL2-K2.1-SC",
    learningIndicator: "Child can describe personal strengths, interests, and how they have grown since KG1; identifies more detailed body parts and their functions",
    indicatorCode: "K2.1.1",
    teachingActivity: "Growth comparison activity: child compares current abilities with KG1; body function discussion; self-portrait with labels",
    coreCompetencies: ["Self-Awareness", "Personal Development"],
    sourcePage: 26,
    verificationStatus: "verified",
  },
  {
    id: "kg2-family-complex",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 2: My Family",
    subStrand: "K2.2 Types and members of my family",
    subStrandCode: "K2.2",
    officialCode: "LL2-K2.2",
    officialIndicatorCode: "K2.2.1",
    contentStandard: "Describes extended family structure and family history",
    contentStandardCode: "LL2-K2.2-SC",
    learningIndicator: "Child can explain family relationships and mention origins/history of family",
    indicatorCode: "K2.2.1",
    teachingActivity: "Extended family tree; family history discussion; sharing of family stories and origin",
    coreCompetencies: ["Social Awareness", "Family Knowledge"],
    sourcePage: 28,
    verificationStatus: "verified",
  },
  {
    id: "kg2-personal-values",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 3: Values and Beliefs",
    subStrand: "K2.3 Our personal values",
    subStrandCode: "K2.3",
    officialCode: "LL2-K2.3",
    officialIndicatorCode: "K2.3.1",
    contentStandard: "Applies personal and cultural values in decision-making situations",
    contentStandardCode: "LL2-K2.3-SC",
    learningIndicator: "Child can state personal values and explain why they matter; distinguishes between right and wrong in familiar situations",
    indicatorCode: "K2.3.1",
    teachingActivity: "Values role-play scenarios; 'what would you do?' situations; discussion of fairness and honesty",
    coreCompetencies: ["Moral Development", "Critical Thinking"],
    sourcePage: 29,
    verificationStatus: "verified",
  },
  {
    id: "kg2-wider-community",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 4: My Local Community",
    subStrand: "K2.4 Knowing the special places in every local community",
    subStrandCode: "K2.4",
    officialCode: "LL2-K2.4",
    officialIndicatorCode: "K2.4.1",
    contentStandard: "Compares communities and identifies diverse community features",
    contentStandardCode: "LL2-K2.4-SC",
    learningIndicator: "Child can describe differences between own community and other communities; identify community helpers in various settings",
    indicatorCode: "K2.4.1",
    teachingActivity: "Community comparison project; visit from community helpers; mapping different community spaces",
    coreCompetencies: ["Community Knowledge", "Comparative Analysis"],
    sourcePage: 30,
    verificationStatus: "verified",
  },
  {
    id: "kg2-nation-ghana",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 5: My Nation Ghana",
    subStrand: "K2.5 History and celebrations of Ghana",
    subStrandCode: "K2.5",
    officialCode: "LL2-K2.5",
    officialIndicatorCode: "K2.5.1",
    contentStandard: "Deepens knowledge of Ghana's history, symbols, and national celebrations",
    contentStandardCode: "LL2-K2.5-SC",
    learningIndicator: "Child can describe Ghana's flag, map basic features, and independence day traditions; understands meaning of key national symbols",
    indicatorCode: "K2.5.1",
    teachingActivity: "Map skills with Ghana; independence day parade discussion; national symbol matching game",
    coreCompetencies: ["National Identity", "Civic Awareness"],
    sourcePage: 31,
    verificationStatus: "verified",
  },
  {
    id: "kg2-environment-study",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 6: All Around Us",
    subStrand: "K2.6 Living things: Domestic and wild animals",
    subStrandCode: "K2.6",
    officialCode: "LL2-K2.6",
    officialIndicatorCode: "K2.6.1",
    contentStandard: "Classifies living things into categories and describes habitats",
    contentStandardCode: "LL2-K2.6-SC",
    learningIndicator: "Child can distinguish between domestic and wild animals; describe basic animal habitats and needs",
    indicatorCode: "K2.6.1",
    teachingActivity: "Animal classification activity; habitat diorama; domestic vs wild animal sorting; pet care discussion",
    coreCompetencies: ["Scientific Inquiry", "Environmental Awareness"],
    sourcePage: 32,
    verificationStatus: "verified",
  },
  {
    id: "kg2-global-connections",
    educationLevel: "KG2",
    class: "KG2",
    learningArea: "Our World and Our People",
    strand: "Thematic Unit 7: My Global Community",
    subStrand: "K2.7 Connecting and communicating with the global community (Financial literacy)",
    subStrandCode: "K2.7",
    officialCode: "LL2-K2.7",
    officialIndicatorCode: "K2.7.1",
    contentStandard: "Introduces basic concepts of global interdependence and financial literacy",
    contentStandardCode: "LL2-K2.7-SC",
    learningIndicator: "Child can explain simple global connections (how goods travel) and basic buying/selling concepts; understand that people in different places produce different things",
    indicatorCode: "K2.7.1",
    teachingActivity: "Classroom market setup; global goods role-play; 'where does my food come from?' discussion; simple transaction role-play",
    coreCompetencies: ["Global Awareness", "Financial Literacy", "Communication"],
    sourcePage: 32,
    verificationStatus: "verified",
  },
];

const KG1_THEMATIC_UNITS = KG_THEMATIC_UNITS.filter((unit) => unit.educationLevel === "KG1");
const KG2_THEMATIC_UNITS = KG_THEMATIC_UNITS.filter((unit) => unit.educationLevel === "KG2");

/**
 * Content-level navigation map from a verified NaCCA thematic unit to the
 * student activity area that hosts practice for its theme. NaCCA nests all seven
 * themes under the learning area "Our World and Our People"; the KG lab exposes
 * practice through the per-area activity modes instead, so each verified unit is
 * attached to the activity area that covers its theme.
 */
export const KG_UNIT_AREA_IDS: Record<string, string> = {
  "kg1-all-about-me": "language-literacy",
  "kg2-all-about-me": "language-literacy",
  "kg1-family-members": "our-world",
  "kg2-family-complex": "environmental-social",
  "kg1-values-beliefs": "our-world",
  "kg2-personal-values": "environmental-social",
  "kg1-local-community": "our-world",
  "kg2-wider-community": "environmental-social",
  "kg1-nation-ghana": "our-world",
  "kg2-nation-ghana": "environmental-social",
  "kg1-all-around-us": "our-world",
  "kg2-environment-study": "environmental-social",
  "kg1-global-community": "language-literacy",
  "kg2-global-connections": "language-literacy",
};

/** Resolves the student activity area that hosts practice for a verified unit. */
export function kgThematicUnitAreaId(unitId: string): string | null {
  return KG_UNIT_AREA_IDS[unitId] ?? null;
}

export const KG_MIN_AGE = 4;

export const KG_CLASS_IDS: Record<string, KgLevelId> = {
  "class-kg1": "kg1",
  "class-kg2": "kg2",
};

export const KG_LEVEL_IDS: KgLevelId[] = ["kg1", "kg2"];

/**
 * Blueprint-derived topic registry. Every entry is marked as blueprint-provided
 * in docs/KG_CURRICULUM.md; none claims verified Ghana Nacca alignment.
 */
export const KG_LEVELS: Record<KgLevelId, KgLevel> = {
  kg1: {
    id: "kg1",
    code: "kg1",
    name: "KG1 · Little Explorers",
    shortName: "KG1",
    ages: "Ages 4–5",
    tagline: "Big choices, bright pictures, tiny discoveries.",
    classId: "class-kg1",
    areas: [
      {
        id: "language-literacy",
        title: "Language & Literacy",
        description: "Letters, sounds, early words and stories.",
        tone: "emerald",
        topics: [
          "Alphabet recognition A–Z",
          "Uppercase and lowercase letters",
          "Beginning letter sounds",
          "Pre-writing strokes",
          "Body, family and home vocabulary",
          "Food, animals, objects and clothing",
          "Nursery rhymes",
          "Short stories",
          "Phonics blending and digraphs",
        ],
      },
      {
        id: "mathematics",
        title: "Mathematics",
        description: "Numbers, counting, comparison and early shape work.",
        tone: "sky",
        topics: [
          "Numbers 1–20",
          "Counting and number recognition",
          "Number tracing",
          "Big/small and tall/short",
          "More/less and related concepts",
          "Basic 2D shapes",
          "Colours",
          "Simple patterns",
        ],
      },
      {
        id: "our-world",
        title: "Our World & Discovery",
        description: "Everyday observations about the child's world.",
        tone: "amber",
        topics: [
          "Weather",
          "Transport",
          "Healthy habits and safety",
          "Animals and plants",
        ],
      },
      {
        id: "creative-arts",
        title: "Creative Arts",
        description: "Simple making, colouring and sound exploration.",
        tone: "violet",
        topics: [
          "Digital colouring",
          "Basic musical instruments",
        ],
      },
    ],
    // Verified NaCCA thematic units (from official KG-Curriculum.pdf, September 2019)
    thematicUnits: KG1_THEMATIC_UNITS,
  },
  kg2: {
    id: "kg2",
    code: "kg2",
    name: "KG2 · Young Discoverers",
    shortName: "KG2",
    ages: "Ages 5–6",
    tagline: "Read, build, count and explain your thinking.",
    classId: "class-kg2",
    areas: [
      {
        id: "language-literacy",
        title: "Language & Literacy",
        description: "From letter mastery to simple comprehension.",
        tone: "emerald",
        topics: [
          "Alphabet mastery",
          "Uppercase/lowercase matching",
          "Phonics blending",
          "CVC words",
          "Word families",
          "Introductory digraphs and blends",
          "Sight words",
          "Simple sentences and comprehension",
          "Guided writing",
          "Phonics sound groups and blending",
          "Long vowel sound groups",
          "Consonant clusters and blending",
        ],
      },
      {
        id: "mathematics",
        title: "Mathematics",
        description: "Number sense to 100, operations and early time concepts.",
        tone: "sky",
        topics: [
          "Number recognition and tracing 1–50",
          "Counting to 100",
          "Before, after and between",
          "Skip counting by 2, 5 and 10",
          "Number words",
          "Addition and subtraction within 10",
          "2D and introductory 3D shapes",
          "Days, months, introductory time and money",
        ],
      },
      {
        id: "environmental-social",
        title: "Environmental & Social Skills",
        description: "Living things, community and feelings.",
        tone: "amber",
        topics: [
          "Living and non-living things",
          "Plants and animals",
          "Animal habitats",
          "Community helpers",
          "Good manners",
          "Emotions and social skills",
        ],
      },
      {
        id: "creative-arts",
        title: "Creative Arts",
        description: "Platform enrichment that supports the literacy and maths goals above.",
        tone: "violet",
        topics: [
          "Pattern art and guided drawing",
          "Story retell with picture prompts",
          "Rhythm and sound patterns",
        ],
      },
    ],
    // Verified NaCCA thematic units (from official KG-Curriculum.pdf, September 2019)
    thematicUnits: KG2_THEMATIC_UNITS,
  },
};

export function getKgLevel(id: KgLevelId): KgLevel {
  return KG_LEVELS[id];
}

/** Maps a seeded class id to a KG level. */
export function kgLevelForClassId(classId?: string | null): KgLevelId | null {
  if (!classId) return null;
  return KG_CLASS_IDS[classId] ?? null;
}

/** Maps loose parent-entered class labels such as "KG2" or "kindergarten 1". */
export function kgLevelFromLabel(value?: string | null): KgLevelId | null {
  const text = (value ?? "").toLowerCase();
  if (/(\bkg\s*1\b|\bkg1\b|kindergarten\s*1)/.test(text)) return "kg1";
  if (/(\bkg\s*2\b|\bkg2\b|kindergarten\s*2)/.test(text)) return "kg2";
  return null;
}

/**
 * True only when a child is explicitly placed in a KG classroom. This is the
 * narrow exception that allows an age-4 KG1 learner past the global minimum
 * age policy without changing that policy for the rest of the platform.
 */
export function isKgPlacement(classId?: string | null, schoolClass?: string | null): boolean {
  return Boolean(kgLevelForClassId(classId) ?? kgLevelFromLabel(schoolClass));
}

export function kgAgeGroupForClassId(classId?: string | null): AgeGroup | null {
  const level = kgLevelForClassId(classId);
  return level ? AGE_GROUPS[level] : null;
}

export function kgAgeGroupForLabel(value?: string | null): AgeGroup | null {
  const level = kgLevelFromLabel(value);
  return level ? AGE_GROUPS[level] : null;
}
