import { ALPHABET_QUESTION_BANK, type BankWordEntry } from "@/constants/alphabet-question-bank";

import type { AgeBand, GeneratedItem, RandomFn } from "./engines";
import { randomInt, shuffled } from "./random";

/**
 * Content packs for the choice, ordering and sorting engines. Every generator
 * is pure and banded by age, and returns items the server can grade.
 */

type BandPool<T> = Record<AgeBand, T[]>;

function pick<T>(pool: BandPool<T>, count: number, band: AgeBand, random: RandomFn): T[] {
  return shuffled(pool[band], random).slice(0, Math.min(count, pool[band].length));
}

function choiceItem(
  itemId: string,
  prompt: string,
  answer: string,
  wrong: string[],
  explanation: string,
  random: RandomFn,
  passage?: string,
): GeneratedItem {
  return {
    itemId,
    prompt,
    answer,
    explanation,
    choices: shuffled([...new Set([answer, ...wrong])], random),
    ...(passage ? { passage } : {}),
  };
}

function numberChoices(
  answer: number,
  min: number,
  max: number,
  random: RandomFn,
  format: (value: number) => string = String,
): string[] {
  const values = new Set<number>([answer]);
  for (const offset of shuffled([1, -1, 2, -2, 3, -3, 5, -5, 10, -10], random)) {
    if (values.size >= 4) break;
    const candidate = answer + offset;
    if (candidate >= min && candidate <= max) values.add(candidate);
  }
  let probe = min;
  while (values.size < 4 && probe <= max) {
    values.add(probe);
    probe += 1;
  }
  return shuffled([...values].map(format), random);
}

/* ------------------------------------------------------------------ literacy */

type RhymeEntry = [word: string, answer: string, wrong: string[]];

const RHYMES: BandPool<RhymeEntry> = {
  "5-7": [
    ["cat", "hat", ["dog", "sun", "pen"]],
    ["sun", "fun", ["cat", "box", "lip"]],
    ["bed", "red", ["cup", "hat", "toy"]],
    ["cake", "lake", ["milk", "fish", "door"]],
    ["star", "car", ["tree", "book", "hand"]],
    ["frog", "dog", ["bird", "rain", "cake"]],
  ],
  "8-11": [
    ["light", "night", ["stone", "paper", "window"]],
    ["dream", "stream", ["mountain", "orange", "candle"]],
    ["ocean", "motion", ["desert", "forest", "pencil"]],
    ["flower", "tower", ["river", "cloud", "market"]],
    ["measure", "treasure", ["journey", "weather", "friend"]],
    ["bright", "tonight", ["quiet", "heavy", "garden"]],
  ],
  "12-15": [
    ["scheme", "theme", ["planet", "engine", "forest"]],
    ["beneath", "wreath", ["summit", "valley", "meadow"]],
    ["precise", "concise", ["ancient", "curious", "faithful"]],
    ["illusion", "conclusion", ["motion", "structure", "evidence"]],
    ["domain", "remain", ["object", "subject", "method"]],
    ["inspire", "desire", ["compare", "collect", "explain"]],
  ],
};

function rhymeItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(RHYMES, count, band, random).map(([word, answer, wrong], index) =>
    choiceItem(
      `r${index + 1}`,
      `Which word rhymes with "${word}"?`,
      answer,
      wrong,
      `"${answer}" rhymes with "${word}".`,
      random,
    ),
  );
}

type SpellingEntry = [correct: string, wrong: string[]];

const SPELLINGS: BandPool<SpellingEntry> = {
  "5-7": [
    ["cat", ["kat", "caat", "cta"]],
    ["dog", ["dogg", "dag", "dgo"]],
    ["sun", ["sunn", "sonn", "sn"]],
    ["book", ["buk", "boook", "bock"]],
    ["tree", ["tre", "trie", "trea"]],
    ["fish", ["fich", "fissh", "fis"]],
  ],
  "8-11": [
    ["because", ["becuase", "becouse", "becaus"]],
    ["friend", ["freind", "frend", "friennd"]],
    ["beautiful", ["beautifull", "beatiful", "beutiful"]],
    ["library", ["libary", "librery", "librairy"]],
    ["science", ["sience", "sceince", "sciense"]],
    ["minute", ["minit", "minutee", "minett"]],
  ],
  "12-15": [
    ["necessary", ["neccessary", "necessery", "necesary"]],
    ["separate", ["seperate", "seperrate", "separrate"]],
    ["definitely", ["definately", "definetly", "definitly"]],
    ["environment", ["enviroment", "environmant", "envirnoment"]],
    ["government", ["goverment", "governmant", "governement"]],
    ["occurred", ["occured", "ocurred", "occurrd"]],
  ],
};

function spellingItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(SPELLINGS, count, band, random).map(([answer, wrong], index) =>
    choiceItem(
      `sp${index + 1}`,
      "Which spelling is correct?",
      answer,
      wrong,
      `"${answer}" is the correct spelling.`,
      random,
    ),
  );
}

type OppositeEntry = [word: string, answer: string, wrong: string[]];

const OPPOSITES: BandPool<OppositeEntry> = {
  "5-7": [
    ["hot", "cold", ["warm", "wet", "soft"]],
    ["big", "small", ["tall", "wide", "fast"]],
    ["up", "down", ["left", "over", "high"]],
    ["happy", "sad", ["angry", "tired", "calm"]],
    ["fast", "slow", ["quick", "early", "loud"]],
    ["open", "closed", ["wide", "empty", "full"]],
  ],
  "8-11": [
    ["ancient", "modern", ["old", "broken", "famous"]],
    ["generous", "selfish", ["kind", "wealthy", "careful"]],
    ["arrive", "depart", ["enter", "travel", "return"]],
    ["victory", "defeat", ["battle", "prize", "effort"]],
    ["gentle", "rough", ["quiet", "slow", "calm"]],
    ["scarce", "plentiful", ["rare", "expensive", "useful"]],
  ],
  "12-15": [
    ["expand", "contract", ["stretch", "divide", "increase"]],
    ["praise", "criticise", ["admire", "ignore", "describe"]],
    ["abundant", "scarce", ["plenty", "ample", "generous"]],
    ["voluntary", "compulsory", ["optional", "willing", "required"]],
    ["temporary", "permanent", ["brief", "lasting", "short"]],
    ["optimistic", "pessimistic", ["hopeful", "positive", "cheerful"]],
  ],
};

function oppositeItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(OPPOSITES, count, band, random).map(([word, answer, wrong], index) =>
    choiceItem(
      `o${index + 1}`,
      `Which word is the opposite of "${word}"?`,
      answer,
      wrong,
      `"${answer}" is the opposite of "${word}".`,
      random,
    ),
  );
}

type ComprehensionEntry = {
  passage: string;
  prompt: string;
  answer: string;
  wrong: string[];
  explanation: string;
};

const COMPREHENSION: BandPool<ComprehensionEntry> = {
  "5-7": [
    {
      passage: "Ama has a red ball. She kicks it to Kwame. Kwame catches the ball.",
      prompt: "What colour is the ball?",
      answer: "Red",
      wrong: ["Blue", "Green", "Yellow"],
      explanation: "The passage says Ama has a red ball.",
    },
    {
      passage: "The sun is hot. Ben drinks water. He feels cool.",
      prompt: "What does Ben drink?",
      answer: "Water",
      wrong: ["Juice", "Milk", "Tea"],
      explanation: "Ben drinks water to feel cool.",
    },
    {
      passage: "Mina feeds her goat every morning. The goat eats grass.",
      prompt: "What does the goat eat?",
      answer: "Grass",
      wrong: ["Rice", "Fruit", "Bread"],
      explanation: "The passage says the goat eats grass.",
    },
    {
      passage: "It is raining. Sara opens her umbrella.",
      prompt: "Why does Sara open her umbrella?",
      answer: "To stay dry",
      wrong: ["To stay warm", "To see the sun", "To catch a bus"],
      explanation: "Sara opens her umbrella because it is raining.",
    },
    {
      passage: "Kofi plants a seed. He waters it each day. A small plant grows.",
      prompt: "What grows from the seed?",
      answer: "A plant",
      wrong: ["A tree", "A flower", "A rock"],
      explanation: "The seed grows into a small plant.",
    },
  ],
  "8-11": [
    {
      passage:
        "When water is heated, it turns into vapour and rises. The vapour cools high in the sky and forms clouds. When the clouds become heavy, rain falls.",
      prompt: "What forms when vapour cools?",
      answer: "Clouds",
      wrong: ["Rain", "Ice", "Wind"],
      explanation: "The vapour cools and forms clouds before rain falls.",
    },
    {
      passage:
        "Plants use sunlight, water and carbon dioxide to make their own food. This process is called photosynthesis. Oxygen is released as a result.",
      prompt: "Which gas is released during photosynthesis?",
      answer: "Oxygen",
      wrong: ["Carbon dioxide", "Nitrogen", "Hydrogen"],
      explanation: "Photosynthesis releases oxygen.",
    },
    {
      passage:
        "Birds such as swallows travel long distances to find food and warmer weather. This movement is called migration. They often return to the same place each year.",
      prompt: "Why do swallows migrate?",
      answer: "To find food and warmer weather",
      wrong: ["To build nests", "To escape predators", "To find mates"],
      explanation: "Swallows migrate to find food and warmer weather.",
    },
    {
      passage:
        "Recycling paper saves trees and uses less energy than making new paper. It also reduces the amount of waste sent to landfills.",
      prompt: "What is one benefit of recycling paper?",
      answer: "It saves trees",
      wrong: ["It makes water", "It cools the air", "It grows plants"],
      explanation: "Recycling paper saves trees and reduces waste.",
    },
    {
      passage:
        "The River Volta is an important source of water in Ghana. People use it for fishing, farming and transport. Dams on the river also generate electricity.",
      prompt: "What do dams on the river generate?",
      answer: "Electricity",
      wrong: ["Coal", "Petrol", "Wind"],
      explanation: "Dams on the Volta generate electricity.",
    },
  ],
  "12-15": [
    {
      passage:
        "Cellular respiration breaks down glucose to release energy. It takes place mainly in the mitochondria and requires oxygen. Carbon dioxide and water are produced as waste products.",
      prompt: "Where does most cellular respiration take place?",
      answer: "In the mitochondria",
      wrong: ["In the nucleus", "In the cell wall", "In the ribosomes"],
      explanation: "Cellular respiration happens mainly in the mitochondria.",
    },
    {
      passage:
        "In a market economy, prices are influenced by supply and demand. When demand rises and supply stays the same, prices tend to increase. When supply is greater than demand, prices tend to fall.",
      prompt: "What happens when demand rises but supply stays the same?",
      answer: "Prices tend to increase",
      wrong: ["Prices tend to fall", "Prices stay the same", "Supply increases automatically"],
      explanation: "Higher demand with unchanged supply pushes prices up.",
    },
    {
      passage:
        "A variable stores a value in a computer program. Reassigning the variable changes the value it holds, but the earlier value is lost unless it was stored somewhere else.",
      prompt: "What happens when a variable is reassigned?",
      answer: "The earlier value is lost unless copied",
      wrong: ["Both values are kept", "The program stops", "A new file is created"],
      explanation: "Reassigning overwrites the stored value unless it was copied.",
    },
    {
      passage:
        "The Industrial Revolution began in Britain in the eighteenth century. New machines and factories changed how goods were made, and many people moved from villages to cities for work.",
      prompt: "Why did many people move to cities during the Industrial Revolution?",
      answer: "To find work in factories",
      wrong: ["To buy farmland", "To attend school", "To escape the rain"],
      explanation: "Factory work drew people from villages to cities.",
    },
    {
      passage:
        "A food web shows how energy moves between organisms. Producers make their own food, consumers eat other organisms, and decomposers break down dead material and return nutrients to the soil.",
      prompt: "What do decomposers return to the soil?",
      answer: "Nutrients",
      wrong: ["Sunlight", "Oxygen only", "New animals"],
      explanation: "Decomposers break down dead material and release nutrients.",
    },
  ],
};

function comprehensionItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(COMPREHENSION, count, band, random).map((entry, index) =>
    choiceItem(
      `c${index + 1}`,
      entry.prompt,
      entry.answer,
      entry.wrong,
      entry.explanation,
      random,
      entry.passage,
    ),
  );
}

/* ------------------------------------------------------------------ numeracy */

const COUNTERS = ["🍎", "⭐", "🐟", "🌻", "🚗", "🎈"];

function countingItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const range = band === "5-7" ? { min: 1, max: 9 } : band === "8-11" ? { min: 4, max: 15 } : { min: 8, max: 20 };
  return Array.from({ length: count }, (_, index) => {
    const amount = randomInt(range.min, range.max, random);
    const emoji = COUNTERS[randomInt(0, COUNTERS.length - 1, random)]!;
    return {
      itemId: `n${index + 1}`,
      prompt: `How many are there? ${Array.from({ length: amount }, () => emoji).join(" ")}`,
      answer: String(amount),
      choices: numberChoices(amount, 0, range.max + 2, random),
      explanation: `There are ${amount} items.`,
    };
  });
}

function compareItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const range = band === "5-7" ? { min: 1, max: 10 } : band === "8-11" ? { min: 1, max: 50 } : { min: -20, max: 100 };
  return Array.from({ length: count }, (_, index) => {
    const a = randomInt(range.min, range.max, random);
    const b = randomInt(range.min, range.max, random);
    const answer = a < b ? "<" : a > b ? ">" : "=";
    return {
      itemId: `cm${index + 1}`,
      prompt: `Choose the correct symbol: ${a} __ ${b}`,
      answer,
      choices: shuffled(["<", ">", "="], random),
      explanation: `${a} is ${a < b ? "less than" : a > b ? "greater than" : "equal to"} ${b}.`,
    };
  });
}

function fractionItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const config =
    band === "5-7"
      ? { denominators: [2, 3, 4], maxMultiplier: 4 }
      : band === "8-11"
        ? { denominators: [2, 3, 4, 5], maxMultiplier: 5 }
        : { denominators: [2, 3, 4, 5, 8], maxMultiplier: 6 };
  return Array.from({ length: count }, (_, index) => {
    const denominator = config.denominators[randomInt(0, config.denominators.length - 1, random)]!;
    const numerator = randomInt(1, denominator - 1, random);
    const multiplier = randomInt(2, config.maxMultiplier, random);
    const total = denominator * multiplier;
    const answer = numerator * multiplier;
    return {
      itemId: `f${index + 1}`,
      prompt: `What is ${numerator}/${denominator} of ${total}?`,
      answer: String(answer),
      choices: numberChoices(answer, 0, total, random),
      explanation: `${total} ÷ ${denominator} = ${multiplier}, then ${multiplier} × ${numerator} = ${answer}.`,
    };
  });
}

function moneyItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const range =
    band === "5-7"
      ? { min: 1, max: 9, extra: 5 }
      : band === "8-11"
        ? { min: 2, max: 20, extra: 10 }
        : { min: 10, max: 50, extra: 20 };
  return Array.from({ length: count }, (_, index) => {
    const price = randomInt(range.min, range.max, random);
    const paid = price + randomInt(1, range.extra, random);
    const change = paid - price;
    return {
      itemId: `m${index + 1}`,
      prompt: `A pencil costs GH₵ ${price}. You pay with GH₵ ${paid}. How much change do you get?`,
      answer: `GH₵ ${change}`,
      choices: numberChoices(change, 0, change + 20, random, (value) => `GH₵ ${value}`),
      explanation: `GH₵ ${paid} − GH₵ ${price} = GH₵ ${change}.`,
    };
  });
}

function numberLineItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const step = band === "5-7" ? 1 : randomInt(1, band === "8-11" ? 5 : 9, random);
  return Array.from({ length: count }, (_, index) => {
    const start = randomInt(0, band === "5-7" ? 9 : 30, random);
    const sequence = Array.from({ length: 4 }, (_, position) => start + position * step);
    const missingIndex = randomInt(0, sequence.length - 1, random);
    const answer = sequence[missingIndex]!;
    return {
      itemId: `nl${index + 1}`,
      prompt: `Fill in the missing number: ${sequence
        .map((value, position) => (position === missingIndex ? "__" : String(value)))
        .join(", ")}`,
      answer: String(answer),
      choices: numberChoices(answer, 0, sequence[3]! + step, random),
      explanation: `The numbers increase by ${step}, so the missing number is ${answer}.`,
    };
  });
}

/* ------------------------------------------------------------------- science */

const HABITAT_BUCKETS = ["Water", "Land", "Air"] as const;

const HABITATS: BandPool<[organism: string, habitat: string]> = {
  "5-7": [
    ["fish", "Water"],
    ["eagle", "Air"],
    ["camel", "Land"],
    ["shark", "Water"],
    ["butterfly", "Air"],
    ["elephant", "Land"],
  ],
  "8-11": [
    ["whale", "Water"],
    ["hawk", "Air"],
    ["lizard", "Land"],
    ["octopus", "Water"],
    ["swallow", "Air"],
    ["tiger", "Land"],
  ],
  "12-15": [
    ["plankton", "Water"],
    ["albatross", "Air"],
    ["scorpion", "Land"],
    ["seahorse", "Water"],
    ["falcon", "Air"],
    ["armadillo", "Land"],
  ],
};

function habitatExplanation(organism: string, habitat: string): string {
  if (habitat === "Water") return `The ${organism} lives in water.`;
  if (habitat === "Air") return `The ${organism} spends most of its time in the air.`;
  return `The ${organism} lives on land.`;
}

function habitatItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(HABITATS, count, band, random).map(([organism, habitat], index) => ({
    itemId: `h${index + 1}`,
    prompt: `Where does the ${organism} live?`,
    answer: habitat,
    buckets: [...HABITAT_BUCKETS],
    explanation: habitatExplanation(organism, habitat),
  }));
}

const LIVING_THINGS: BandPool<[thing: string, answer: "Living" | "Non-living"]> = {
  "5-7": [
    ["tree", "Living"],
    ["dog", "Living"],
    ["rock", "Non-living"],
    ["chair", "Non-living"],
    ["fish", "Living"],
    ["cloud", "Non-living"],
  ],
  "8-11": [
    ["mushroom", "Living"],
    ["grass", "Living"],
    ["plastic", "Non-living"],
    ["bacteria", "Living"],
    ["sand", "Non-living"],
    ["insect", "Living"],
  ],
  "12-15": [
    ["yeast", "Living"],
    ["crystal", "Non-living"],
    ["seed", "Living"],
    ["steel", "Non-living"],
    ["fern", "Living"],
    ["glass", "Non-living"],
  ],
};

function livingItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(LIVING_THINGS, count, band, random).map(([thing, answer], index) => ({
    itemId: `l${index + 1}`,
    prompt: `Is the ${thing} living or non-living?`,
    answer,
    buckets: ["Living", "Non-living"],
    explanation:
      answer === "Living"
        ? `The ${thing} grows and needs energy, so it is living.`
        : `The ${thing} does not grow or need food, so it is non-living.`,
  }));
}

type ScienceStatement = [statement: string, isTrue: boolean, explanation: string];

const SCIENCE_STATEMENTS: BandPool<ScienceStatement> = {
  "5-7": [
    ["Fish can breathe air.", false, "Fish use gills to breathe in water."],
    ["Plants need water to grow.", true, "Plants need water, light and air."],
    ["The Sun is a star.", true, "The Sun is the star closest to Earth."],
    ["Ice is hot.", false, "Ice is frozen water and is cold."],
    ["Birds have feathers.", true, "Feathers help birds stay warm and fly."],
    ["A rock can grow.", false, "Rocks do not grow like living things."],
  ],
  "8-11": [
    ["Gravity pulls objects toward Earth.", true, "Gravity is a force that pulls objects together."],
    ["Plants make food using sunlight.", true, "Plants make food through photosynthesis."],
    ["Sound travels faster than light.", false, "Light travels much faster than sound."],
    ["The Moon makes its own light.", false, "The Moon reflects light from the Sun."],
    ["Water boils at 50 °C at sea level.", false, "Water boils at 100 °C at sea level."],
    ["A cell is the smallest unit of life.", true, "Cells are the basic units of living things."],
  ],
  "12-15": [
    ["Photosynthesis releases oxygen.", true, "Oxygen is released as a product of photosynthesis."],
    ["Newton's third law applies only to contact forces.", false, "It also applies to non-contact forces such as magnetism."],
    ["In binary, 101 equals 5.", true, "1×4 + 0×2 + 1×1 = 5."],
    ["An ecosystem includes only living things.", false, "An ecosystem also includes water, soil and air."],
    ["Atoms are made of protons, neutrons and electrons.", true, "These are the main subatomic particles."],
    ["Mass and weight are the same thing.", false, "Mass is the amount of matter; weight is the force of gravity."],
  ],
};

function scienceStatementItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(SCIENCE_STATEMENTS, count, band, random).map(([statement, isTrue, explanation], index) =>
    choiceItem(
      `tf${index + 1}`,
      `True or false? ${statement}`,
      isTrue ? "True" : "False",
      [isTrue ? "False" : "True"],
      explanation,
      random,
    ),
  );
}

/* ---------------------------------------------------------- critical thinking */

type OddEntry = [odd: string, others: string[], explanation: string];

const ODD_ONES: BandPool<OddEntry> = {
  "5-7": [
    ["carrot", ["apple", "banana", "orange"], "A carrot is a vegetable; the others are fruits."],
    ["table", ["cat", "dog", "cow"], "A table is furniture; the others are animals."],
    ["seven", ["red", "blue", "green"], "Seven is a number; the others are colours."],
    ["banana", ["circle", "square", "triangle"], "A banana is not a shape; the others are shapes."],
    ["dog", ["rose", "tulip", "daisy"], "A dog is an animal; the others are flowers."],
    ["rain", ["Mars", "Venus", "Earth"], "Rain is weather; the others are planets."],
  ],
  "8-11": [
    ["chair", ["mammal", "bird", "reptile"], "A chair is furniture; the others are animal groups."],
    ["painting", ["guitar", "piano", "drum"], "A painting is visual art; the others are instruments."],
    ["sugar", ["oxygen", "nitrogen", "carbon dioxide"], "Sugar is not a gas; the others are gases."],
    ["triangle", ["addition", "subtraction", "division"], "A triangle is a shape; the others are operations."],
    ["January", ["Monday", "Friday", "Sunday"], "January is a month; the others are days."],
    ["whale", ["shark", "salmon", "tuna"], "A whale is a mammal; the others are fish."],
  ],
  "12-15": [
    ["comma", ["adjective", "noun", "verb"], "A comma is punctuation; the others are parts of speech."],
    ["radius", ["sine", "cosine", "tangent"], "A radius is a length; the others are trigonometric functions."],
    ["paragraph", ["loop", "variable", "function"], "A paragraph is text; the others are programming concepts."],
    ["chlorophyll", ["mitochondria", "nucleus", "ribosome"], "Chlorophyll is a pigment; the others are cell structures."],
    ["enzyme", ["protein", "carbohydrate", "lipid"], "An enzyme is a protein that speeds up reactions; the others are nutrient groups."],
    ["hypothesis", ["metre", "kilogram", "second"], "A hypothesis is an idea to test; the others are SI units."],
  ],
};

function oddOneOutItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(ODD_ONES, count, band, random).map(([answer, others, explanation], index) =>
    choiceItem(`oo${index + 1}`, "Which one does not belong?", answer, others, explanation, random),
  );
}

type AnalogyEntry = [a: string, b: string, c: string, answer: string, wrong: string[], explanation: string];

const ANALOGIES: BandPool<AnalogyEntry> = {
  "5-7": [
    ["Bird", "nest", "Bee", "hive", ["web", "cave", "pond"], "Bees live in a hive."],
    ["Hand", "glove", "Foot", "sock", ["shoe", "hat", "belt"], "A sock covers a foot like a glove covers a hand."],
    ["Teacher", "school", "Doctor", "hospital", ["market", "farm", "office"], "Doctors work in a hospital."],
    ["Pencil", "write", "Scissors", "cut", ["draw", "read", "paint"], "Scissors are used to cut."],
    ["Sun", "day", "Moon", "night", ["morning", "evening", "week"], "The Moon is seen at night."],
  ],
  "8-11": [
    ["Author", "book", "Composer", "music", ["painting", "dance", "poem"], "A composer creates music."],
    ["Wheel", "car", "Wing", "plane", ["boat", "train", "bicycle"], "Wings help a plane move through the air."],
    ["Puppy", "dog", "Kitten", "cat", ["rabbit", "cow", "horse"], "A kitten grows into a cat."],
    ["Doctor", "patient", "Teacher", "student", ["school", "book", "lesson"], "A teacher works with a student."],
    ["Seed", "plant", "Egg", "bird", ["fish", "nest", "tree"], "A bird hatches from an egg."],
    ["Pen", "writer", "Brush", "painter", ["canvas", "wall", "colour"], "A painter uses a brush."],
  ],
  "12-15": [
    ["Data", "analysis", "Flour", "bread", ["water", "oven", "shop"], "Flour is processed into bread as data is processed by analysis."],
    ["Compiler", "source code", "Translator", "language", ["book", "speech", "dictionary"], "A translator converts one language to another."],
    ["Photosynthesis", "plant", "Digestion", "animal", ["sunlight", "water", "soil"], "Digestion breaks down food in animals."],
    ["Architect", "building", "Choreographer", "dance", ["music", "stage", "costume"], "A choreographer designs dance."],
    ["Pen", "writer", "Scalpel", "surgeon", ["nurse", "patient", "medicine"], "A scalpel is a tool used by a surgeon."],
    ["Thermometer", "temperature", "Barometer", "pressure", ["rain", "wind", "humidity"], "A barometer measures pressure."],
  ],
};

function analogyItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(ANALOGIES, count, band, random).map(([a, b, c, answer, wrong, explanation], index) =>
    choiceItem(
      `a${index + 1}`,
      `${a} is to ${b} as ${c} is to ___`,
      answer,
      wrong,
      explanation,
      random,
    ),
  );
}

type SequenceEntry = { prompt: string; steps: string[] };

const STORY_ORDERS: BandPool<SequenceEntry> = {
  "5-7": [
    { prompt: "Put the morning routine in order.", steps: ["Wake up", "Brush your teeth", "Eat breakfast", "Go to school"] },
    { prompt: "Put the plant's growth in order.", steps: ["Plant the seed", "Water it", "A shoot appears", "The plant grows tall"] },
    { prompt: "Put making tea in order.", steps: ["Boil the water", "Put tea in a cup", "Pour in the hot water", "Stir and drink"] },
    { prompt: "Put getting ready for bed in order.", steps: ["Finish your homework", "Brush your teeth", "Put on pyjamas", "Go to sleep"] },
  ],
  "8-11": [
    { prompt: "Put the water cycle in order.", steps: ["Water evaporates", "Vapour cools", "Clouds form", "Rain falls"] },
    { prompt: "Put making a sandwich in order.", steps: ["Take two slices of bread", "Spread butter", "Add the filling", "Close the sandwich"] },
    { prompt: "Put writing a story in order.", steps: ["Plan your ideas", "Write a draft", "Edit your work", "Share the story"] },
    { prompt: "Put the school day in order.", steps: ["Arrive at school", "Attend lessons", "Eat lunch", "Go home"] },
  ],
  "12-15": [
    { prompt: "Put the scientific method in order.", steps: ["Ask a question", "Form a hypothesis", "Run an experiment", "Analyse the results", "Draw a conclusion"] },
    { prompt: "Put the software release in order.", steps: ["Write the code", "Run the tests", "Fix any errors", "Deploy the app"] },
    { prompt: "Put writing an essay in order.", steps: ["Plan your argument", "Write a draft", "Edit and improve", "Publish the final version"] },
    { prompt: "Put cell division in order.", steps: ["The cell grows", "The DNA is copied", "The cell divides", "Two new cells form"] },
  ],
};

function storyOrderItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(STORY_ORDERS, count, band, random).map((entry, index) => ({
    itemId: `so${index + 1}`,
    prompt: entry.prompt,
    choices: shuffled(entry.steps, random),
    answer: [...entry.steps],
    ordered: true,
    explanation: `The correct order is: ${entry.steps.join(" → ")}.`,
  }));
}

/* -------------------------------------------------------------- programming */

function booleanItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const allowNot = band === "12-15";
  return Array.from({ length: count }, (_, index) => {
    const a = random() < 0.5;
    const b = random() < 0.5;
    const useNot = allowNot && random() < 0.3;
    if (useNot) {
      const answer = !a;
      return {
        itemId: `b${index + 1}`,
        prompt: `NOT ${a ? "true" : "false"} = ?`,
        answer: answer ? "True" : "False",
        choices: shuffled(["True", "False"], random),
        explanation: `NOT flips the value, so NOT ${a ? "true" : "false"} is ${answer ? "true" : "false"}.`,
      };
    }
    const op = random() < 0.5 ? "AND" : "OR";
    const answer = op === "AND" ? a && b : a || b;
    return {
      itemId: `b${index + 1}`,
      prompt: `${a ? "true" : "false"} ${op} ${b ? "true" : "false"} = ?`,
      answer: answer ? "True" : "False",
      choices: shuffled(["True", "False"], random),
      explanation: `${op} returns ${answer ? "true" : "false"} for these values.`,
    };
  });
}

type BugEntry = {
  passage: string;
  prompt: string;
  answer: string;
  wrong: string[];
  explanation: string;
};

const BUGS: BandPool<BugEntry> = {
  "5-7": [
    {
      passage: "1 print('Hello')\n2 prnt('Bye')",
      prompt: "Which line has a spelling mistake?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "'prnt' should be 'print'.",
    },
    {
      passage: "1 name = 'Ama'\n2 print(nam)",
      prompt: "Which line uses the wrong variable name?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "The variable is 'name', not 'nam'.",
    },
    {
      passage: "1 color = 'red'\n2 color = = 'blue'",
      prompt: "Which line has a typing mistake?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "Assignment uses one equals sign.",
    },
    {
      passage: "1 print(3 + 4)\n2 print(3 + )",
      prompt: "Which line is missing a number?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "Line 2 has no number after the plus sign.",
    },
  ],
  "8-11": [
    {
      passage: "1 total = 2 + 3\n2 print(totl)",
      prompt: "Which line uses the wrong variable name?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "The variable is 'total', not 'totl'.",
    },
    {
      passage: "1 if score > 10\n2 print('Win')",
      prompt: "Which line is missing a colon?",
      answer: "Line 1",
      wrong: ["Line 2"],
      explanation: "Python if statements end with a colon.",
    },
    {
      passage: "1 x = 5\n2 print('x')",
      prompt: "Which line prints the letter x instead of the value?",
      answer: "Line 2",
      wrong: ["Line 1"],
      explanation: "Quotes turn the variable name into text.",
    },
    {
      passage: "1 for i in range(3)\n2 print(i)",
      prompt: "Which line is missing a colon?",
      answer: "Line 1",
      wrong: ["Line 2"],
      explanation: "A Python for loop ends with a colon.",
    },
    {
      passage: "1 total = 0\n2 total = total +\n3 print(total)",
      prompt: "Which line is missing a value?",
      answer: "Line 2",
      wrong: ["Line 1", "Line 3"],
      explanation: "Line 2 adds nothing to total.",
    },
  ],
  "12-15": [
    {
      passage: "1 let total = 0;\n2 for (let i = 0; i <= 3; i++) {\n3 total += i;\n4 }",
      prompt: "Which line causes four iterations instead of three?",
      answer: "Line 2",
      wrong: ["Line 1", "Line 3", "Line 4"],
      explanation: "i <= 3 runs for 0, 1, 2 and 3; use i < 3 for three.",
    },
    {
      passage: "1 if (x = 5) {\n2 run();\n3 }",
      prompt: "Which line uses assignment instead of comparison?",
      answer: "Line 1",
      wrong: ["Line 2", "Line 3"],
      explanation: "= assigns a value; === compares values.",
    },
    {
      passage: "1 function add(a, b) {\n2 return a - b;\n3 }",
      prompt: "Which line returns the wrong result for addition?",
      answer: "Line 2",
      wrong: ["Line 1", "Line 3"],
      explanation: "Addition should return a + b.",
    },
    {
      passage: "1 const items = [1, 2, 3];\n2 for (let i = 0; i <= items.length; i++) {\n3 print(items[i]);\n4 }",
      prompt: "Which line runs one step past the end of the array?",
      answer: "Line 2",
      wrong: ["Line 1", "Line 3", "Line 4"],
      explanation: "Use i < items.length so the loop stops at the last item.",
    },
  ],
};

function bugHuntItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(BUGS, count, band, random).map((entry, index) =>
    choiceItem(`bug${index + 1}`, entry.prompt, entry.answer, entry.wrong, entry.explanation, random, entry.passage),
  );
}

const COMMAND_SEQUENCES: BandPool<SequenceEntry> = {
  "5-7": [
    { prompt: "Put the robot steps in order to reach the star.", steps: ["Move forward", "Turn right", "Move forward", "Pick up the star"] },
    { prompt: "Put drawing a square in order.", steps: ["Draw one side", "Turn the pen", "Draw the next side", "Repeat until four sides"] },
    { prompt: "Put getting a drink in order.", steps: ["Pick up the cup", "Open the bottle", "Pour the water", "Drink"] },
  ],
  "8-11": [
    { prompt: "Put the robot steps in order to collect the flag.", steps: ["Move forward", "Turn left", "Move forward", "Pick up the flag"] },
    { prompt: "Put making a sandwich in order.", steps: ["Get the bread", "Add the filling", "Close the sandwich", "Put it on a plate"] },
    { prompt: "Put saving a file in order.", steps: ["Open the file", "Make your changes", "Click save", "Close the file"] },
  ],
  "12-15": [
    { prompt: "Put running a program in order.", steps: ["Write the code", "Save the file", "Run the program", "Check the output"] },
    { prompt: "Put fixing a bug in order.", steps: ["Read the error message", "Find the faulty line", "Change the code", "Run the tests again"] },
    { prompt: "Put a data pipeline in order.", steps: ["Collect the data", "Clean the data", "Analyse the data", "Visualise the results"] },
    { prompt: "Put publishing a website in order.", steps: ["Build the site", "Run the checks", "Deploy it", "Share the link"] },
  ],
};

function commandSequenceItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(COMMAND_SEQUENCES, count, band, random).map((entry, index) => ({
    itemId: `cs${index + 1}`,
    prompt: entry.prompt,
    choices: shuffled(entry.steps, random),
    answer: [...entry.steps],
    ordered: true,
    explanation: `The correct order is: ${entry.steps.join(" → ")}.`,
  }));
}

/* --------------------------------------------------- ported child-hub games */

/** Picks from a flat pool without repeating the same source item. */
function pickFlat<T>(pool: readonly T[], count: number, random: RandomFn): T[] {
  return shuffled(pool, random).slice(0, Math.min(count, pool.length));
}

const ALPHABET_WORDS: readonly BankWordEntry[] = ALPHABET_QUESTION_BANK;

function otherLetterWords(
  target: BankWordEntry,
  random: RandomFn,
  count = 3,
  accept: (entry: BankWordEntry) => boolean = () => true,
): string[] {
  return pickFlat(
    ALPHABET_WORDS.filter(
      (entry) => entry.letter !== target.letter && entry.word !== target.word && accept(entry),
    ),
    count,
    random,
  ).map((entry) => entry.word);
}

function beginningSoundItems(count: number, random: RandomFn): GeneratedItem[] {
  return pickFlat(ALPHABET_WORDS, count, random).map((target, index) =>
    choiceItem(
      `bs${index + 1}`,
      `Which word begins with the letter "${target.letter.toUpperCase()}"?`,
      target.word,
      otherLetterWords(target, random),
      `"${target.word}" begins with ${target.letter.toUpperCase()}.`,
      random,
    ),
  );
}

function listenPickItems(count: number, random: RandomFn): GeneratedItem[] {
  return pickFlat(ALPHABET_WORDS, count, random).map((target, index) =>
    choiceItem(
      `ls${index + 1}`,
      `Which word matches this clue: "${target.clue}"?`,
      target.word,
      otherLetterWords(target, random),
      `The clue describes "${target.word}".`,
      random,
    ),
  );
}

function pictureWordItems(count: number, random: RandomFn): GeneratedItem[] {
  return pickFlat(ALPHABET_WORDS, count, random).map((target, index) =>
    choiceItem(
      `pw${index + 1}`,
      `${target.emoji} Which word matches the picture?`,
      target.word,
      otherLetterWords(target, random),
      `The picture shows "${target.word}".`,
      random,
    ),
  );
}

function letterPopItems(count: number, random: RandomFn): GeneratedItem[] {
  const letters = [...new Set(ALPHABET_WORDS.map((entry) => entry.letter))];
  return pickFlat(letters, count, random).map((letter, index) => {
    const answer = letter.toLowerCase();
    const wrong = pickFlat(
      letters.filter((candidate) => candidate !== letter),
      3,
      random,
    ).map((candidate) => candidate.toLowerCase());
    return choiceItem(
      `lp${index + 1}`,
      `Pop the lowercase letter that matches "${letter.toUpperCase()}".`,
      answer,
      wrong,
      `${letter.toUpperCase()} and ${answer} are the same letter.`,
      random,
    );
  });
}

function upperLowerItems(count: number, random: RandomFn): GeneratedItem[] {
  const letters = [...new Set(ALPHABET_WORDS.map((entry) => entry.letter))];
  return pickFlat(letters, count, random).map((letter, index) => {
    const answer = letter.toLowerCase();
    const wrong = pickFlat(
      letters.filter((candidate) => candidate !== letter),
      3,
      random,
    ).map((candidate) => candidate.toLowerCase());
    return {
      itemId: `ul${index + 1}`,
      prompt: `Match the uppercase letter "${letter.toUpperCase()}" to its lowercase partner.`,
      choices: shuffled([answer, ...wrong], random),
      answer,
      explanation: `${letter.toUpperCase()} becomes ${answer} in lowercase.`,
    };
  });
}

function phonemePopItems(count: number, random: RandomFn): GeneratedItem[] {
  return pickFlat(ALPHABET_WORDS, count, random).map((target, index) => {
    const ending = target.word.slice(-1).toLowerCase();
    return choiceItem(
      `ph${index + 1}`,
      `Which word ends with the letter "${ending}"?`,
      target.word,
      otherLetterWords(target, random, 3, (entry) => entry.word.slice(-1).toLowerCase() !== ending),
      `"${target.word}" ends with the letter "${ending}".`,
      random,
    );
  });
}

function rhymeBlenderItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(RHYMES, count, band, random).map(([word, answer, wrong], index) =>
    choiceItem(
      `rb${index + 1}`,
      `Which word rhymes with "${word}"?`,
      answer,
      wrong,
      `"${answer}" rhymes with "${word}".`,
      random,
    ),
  );
}

type BrainPuzzleItem = { label: string; emoji?: string };
type BrainPuzzle = {
  items: BrainPuzzleItem[];
  answer: string;
  explanation: string;
};

const BRAIN_PUZZLES: BandPool<BrainPuzzle> = {
  "5-7": [
    {
      items: [{ label: "Apple", emoji: "🍎" }, { label: "Banana", emoji: "🍌" }, { label: "Car", emoji: "🚗" }, { label: "Mango", emoji: "🥭" }],
      answer: "Car",
      explanation: "An apple, banana and mango are fruits, but a car is a vehicle.",
    },
    {
      items: [{ label: "Lion", emoji: "🦁" }, { label: "Pencil", emoji: "✏️" }, { label: "Elephant", emoji: "🐘" }, { label: "Zebra", emoji: "🦓" }],
      answer: "Pencil",
      explanation: "A lion, elephant and zebra are animals, but a pencil is a tool.",
    },
    {
      items: [{ label: "Sun", emoji: "☀️" }, { label: "Moon", emoji: "🌙" }, { label: "Star", emoji: "⭐" }, { label: "Fish", emoji: "🐟" }],
      answer: "Fish",
      explanation: "The sun, moon and stars are in the sky, but a fish lives in water.",
    },
    {
      items: [{ label: "Drum", emoji: "🥁" }, { label: "Violin", emoji: "🎻" }, { label: "Umbrella", emoji: "☂️" }, { label: "Xylophone", emoji: "🎶" }],
      answer: "Umbrella",
      explanation: "A drum, violin and xylophone make music, but an umbrella keeps you dry.",
    },
  ],
  "8-11": [
    {
      items: [{ label: "Dog", emoji: "🐶" }, { label: "Cat", emoji: "🐱" }, { label: "Whale", emoji: "🐳" }, { label: "Shark", emoji: "🦈" }],
      answer: "Shark",
      explanation: "Dogs, cats and whales are mammals, but a shark is a fish.",
    },
    {
      items: [{ label: "Ice", emoji: "🧊" }, { label: "Rock", emoji: "🪨" }, { label: "Steam", emoji: "💨" }, { label: "Wood", emoji: "🪵" }],
      answer: "Steam",
      explanation: "Ice, rock and wood are solids at room temperature, but steam is a gas.",
    },
    {
      items: [{ label: "Run", emoji: "🏃" }, { label: "Jump", emoji: "🦘" }, { label: "Sing", emoji: "🎤" }, { label: "Blue", emoji: "🔵" }],
      answer: "Blue",
      explanation: "Run, jump and sing are verbs, but blue is a colour.",
    },
    {
      items: [{ label: "2", emoji: "2️⃣" }, { label: "4", emoji: "4️⃣" }, { label: "6", emoji: "6️⃣" }, { label: "7", emoji: "7️⃣" }],
      answer: "7",
      explanation: "2, 4 and 6 are even numbers, but 7 is odd.",
    },
  ],
  "12-15": [
    {
      items: [{ label: "2" }, { label: "3" }, { label: "5" }, { label: "9" }],
      answer: "9",
      explanation: "2, 3 and 5 are prime numbers, but 9 is divisible by 3.",
    },
    {
      items: [{ label: "Solar" }, { label: "Wind" }, { label: "Hydro" }, { label: "Coal" }],
      answer: "Coal",
      explanation: "Solar, wind and hydro power are renewable, but coal is a fossil fuel.",
    },
    {
      items: [{ label: "Oxygen" }, { label: "Iron" }, { label: "Carbon" }, { label: "Water" }],
      answer: "Water",
      explanation: "Oxygen, iron and carbon are elements, but water is a compound.",
    },
    {
      items: [{ label: "Loop" }, { label: "Variable" }, { label: "Function" }, { label: "Paragraph" }],
      answer: "Paragraph",
      explanation: "A loop, variable and function are programming ideas, but a paragraph is writing.",
    },
  ],
};

function brainPuzzleItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(BRAIN_PUZZLES, count, band, random).map((puzzle, index) => {
    const labels = puzzle.items.map((item) => item.label);
    const prompt = `Which one does not belong? ${puzzle.items
      .map((item) => (item.emoji ? `${item.emoji} ${item.label}` : item.label))
      .join(" · ")}`;
    return choiceItem(
      `bz${index + 1}`,
      prompt,
      puzzle.answer,
      labels.filter((label) => label !== puzzle.answer),
      puzzle.explanation,
      random,
    );
  });
}

function wordBuilderItems(count: number, random: RandomFn): GeneratedItem[] {
  const words = [...new Map(
    ALPHABET_WORDS.filter((entry) => /^[a-z]{3,6}$/i.test(entry.word.trim()))
      .map((entry) => [entry.word.trim().toLowerCase(), entry]),
  ).values()];
  return pickFlat(words, count, random).map((entry, index) => {
    const word = entry.word.trim().toLowerCase();
    const letters = [...word];
    return {
      itemId: `wd${index + 1}`,
      prompt: `${entry.emoji} ${entry.clue} Build the ${letters.length}-letter word.`,
      choices: shuffled(letters, random),
      answer: letters,
      ordered: true,
      explanation: `The word is "${word}".`,
    };
  });
}

function alphabetMemoryItems(count: number, random: RandomFn): GeneratedItem[] {
  const pool = [...new Map(ALPHABET_WORDS.map((entry) => [entry.emoji, entry])).values()];
  const chosen = pickFlat(pool, Math.min(count, 6), random);
  const items: GeneratedItem[] = [];
  chosen.forEach((entry, index) => {
    const pairId = `alphabet-pair-${index + 1}`;
    const firstId = `am${index + 1}a`;
    const secondId = `am${index + 1}b`;
    for (const itemId of [firstId, secondId]) {
      items.push({
        itemId,
        prompt: "Find the matching pair",
        image: entry.emoji,
        answer: [firstId, secondId],
        pairId,
        explanation: `The two ${entry.word} cards match.`,
      });
    }
  });
  return shuffled(items, random);
}

function bubblePopItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const step = [1, 2, 5][index % 3]!;
    const start = 1 + randomInt(0, 5);
    const length = band === "5-7" ? 3 : 4;
    const sequence = Array.from({ length }, (_, position) => start + position * step);
    const answer = start + length * step;
    return {
      itemId: `bb${index + 1}`,
      prompt: `Count by ${step}s: ${sequence.join(", ")}, ?`,
      answer: String(answer),
      choices: numberChoices(answer, 0, answer + step * 3, random),
      explanation: `The numbers go up by ${step} each time, so the next number is ${answer}.`,
    };
  });
}

function numberDetectiveItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const max = band === "5-7" ? 9 : 30;
  return Array.from({ length: count }, (_, index) => {
    const number = 1 + randomInt(0, max);
    const more = index % 2 === 0;
    const answer = more ? number + 1 : Math.max(0, number - 1);
    return {
      itemId: `nd${index + 1}`,
      prompt: more
        ? `I am one more than ${number}. What number am I?`
        : `I am one less than ${number}. What number am I?`,
      answer: String(answer),
      choices: numberChoices(answer, 0, max + 2, random),
      explanation: more
        ? `One more than ${number} is ${answer}.`
        : `One less than ${number} is ${answer}.`,
    };
  });
}

function tenFrameItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const max = band === "5-7" ? 5 : 10;
  return Array.from({ length: count }, (_, index) => {
    const filled = randomInt(2, max);
    const dots = `${"●".repeat(filled)}${"○".repeat(10 - filled)}`;
    return {
      itemId: `tf${index + 1}`,
      prompt: `How many dots are filled? ${dots}`,
      answer: String(filled),
      choices: numberChoices(filled, 0, 10, random),
      explanation: `There are ${filled} filled dots and ${10 - filled} empty spaces.`,
    };
  });
}

/* ------------------------------------- new developer-added game packs */

const SCIENCE_QUIZ: BandPool<[statement: string, isTrue: boolean, explanation: string]> = {
  "5-7": [
    ["A duck swims in water.", true, "Ducks use their bodies and flippers to swim."],
    ["Plants eat soil.", false, "Plants make food from light, water and air."],
    ["Rain falls from clouds.", true, "Clouds hold water that falls as rain."],
    ["A fish can fly.", false, "Fish swim; only some birds and insects fly."],
    ["The Sun is a planet.", false, "The Sun is a star."],
    ["Ice is cold.", true, "Ice is frozen water."],
  ],
  "8-11": [
    ["Plants absorb water through roots.", true, "Roots take in water and nutrients."],
    ["Sound needs a medium.", true, "Sound travels through air, water or solid objects."],
    ["The heart pumps blood.", true, "The heart pumps blood around the body."],
    ["The Moon makes its own light.", false, "The Moon reflects sunlight."],
    ["Water boils at 50 degrees.", false, "Water boils at 100 degrees Celsius at sea level."],
    ["A seed contains a baby plant.", true, "A seed holds the embryo of a new plant."],
  ],
  "12-15": [
    ["Entropy increases in closed systems.", true, "Closed systems move toward greater disorder."],
    ["DNA uses four bases.", true, "DNA uses adenine, thymine, guanine and cytosine."],
    ["Mitochondria produce ATP.", true, "Mitochondria release energy as ATP."],
    ["Mass and weight are identical.", false, "Mass is matter; weight is the force of gravity."],
    ["Photosynthesis stores solar energy.", true, "Photosynthesis converts light into chemical energy."],
    ["Antibiotics kill viruses.", false, "Antibiotics treat bacteria, not viruses."],
  ],
};

function scienceQuizItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return pick(SCIENCE_QUIZ, count, band, random).map(([statement, isTrue, explanation], index) =>
    choiceItem(
      `sq${index + 1}`,
      `True or false? ${statement}`,
      isTrue ? "True" : "False",
      [isTrue ? "False" : "True"],
      explanation,
      random,
    ),
  );
}

const VOCAB_PAIRS: BandPool<[word: string, meaning: string]> = {
  "5-7": [
    ["puppy", "a baby dog"],
    ["baker", "a person who makes bread"],
    ["cloud", "a puff of water in the sky"],
    ["frog", "a small green animal that jumps"],
    ["paint", "colour used on a surface"],
    ["sunny", "full of sunshine"],
  ],
  "8-11": [
    ["habitat", "the natural home of a living thing"],
    ["gravity", "the force that pulls objects down"],
    ["fraction", "a part of a whole"],
    ["evidence", "facts that support an idea"],
    ["sentence", "words that make sense together"],
    ["energy", "the ability to do work"],
  ],
  "12-15": [
    ["photosynthesis", "plants making food using light"],
    ["variable", "a symbol that stands for a value"],
    ["ecosystem", "living things and their environment"],
    ["iteration", "repeating steps in a process"],
    ["hypothesis", "a testable explanation"],
    ["function", "a block of code that performs a task"],
  ],
};

function vocabItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const pool = shuffled(VOCAB_PAIRS[band], random).slice(0, Math.min(count, VOCAB_PAIRS[band].length));
  const items = pool.map(([word, meaning], index) => {
    const wrong = shuffled(
      pool.filter(([, other]) => other !== meaning).map(([, other]) => other),
      random,
    ).slice(0, 3);
    const choices = shuffled([meaning, ...wrong], random);
    return {
      itemId: `v${index + 1}`,
      prompt: word,
      choices,
      answer: meaning,
      explanation: `${word} means ${meaning}.`,
    };
  });
  return items;
}

const SHAPE_GROUPS: BandPool<[shape: string, group: string]> = {
  "5-7": [
    ["circle", "Round"],
    ["square", "Straight"],
    ["star", "Round"],
    ["triangle", "Straight"],
    ["oval", "Round"],
    ["rectangle", "Straight"],
  ],
  "8-11": [
    ["hexagon", "Straight"],
    ["heart", "Round"],
    ["pentagon", "Straight"],
    ["crescent", "Round"],
    ["trapezoid", "Straight"],
    ["ellipse", "Round"],
  ],
  "12-15": [
    ["spiral", "Round"],
    ["cross", "Straight"],
    ["octagon", "Straight"],
    ["pyramid", "Straight"],
    ["sphere", "Solid"],
    ["cube", "Solid"],
  ],
};

function shapeSortItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const pool = shuffled(SHAPE_GROUPS[band], random).slice(0, Math.min(count, SHAPE_GROUPS[band].length));
  const groups = [...new Set(pool.map(([, group]) => group))];
  return pool.map(([shape, group], index) => ({
    itemId: `sh${index + 1}`,
    prompt: `Which group does the ${shape} belong to?`,
    answer: group,
    buckets: groups,
    explanation: `The ${shape} is a ${group.toLowerCase()} shape.`,
  }));
}

function placeValueItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const max = band === "5-7" ? 999 : band === "8-11" ? 9999 : 99999;
  const min = band === "5-7" ? 100 : 1000;
  return Array.from({ length: count }, (_, index) => {
    const value = min + Math.floor(random() * (max - min + 1));
    const digits = String(value).split("").map((digit) => Number(digit));
    const placeIndex = Math.floor(random() * digits.length);
    const placePower = digits.length - 1 - placeIndex;
    const placeNames = ["ones", "tens", "hundreds", "thousands", "ten-thousands"] as const;
    const placeName = placeNames[placePower] ?? "ones";
    const digit = digits[placeIndex] ?? 0;
    const answerValue = digit * 10 ** placePower;
    const wrong = new Set<string>();
    wrong.add(String(digit));
    wrong.add(String(answerValue + 10 ** placePower));
    if (answerValue - 10 ** placePower >= 0) wrong.add(String(answerValue - 10 ** placePower));
    wrong.add(String((digit || 1) * 10 ** Math.max(0, placePower - 1)));
    const choices = shuffled(
      [String(answerValue), ...[...wrong].filter((choice) => choice !== String(answerValue))].slice(0, 4),
      random,
    ).slice(0, 4);
    return {
      itemId: `pv${index + 1}`,
      prompt: `In ${value.toLocaleString()}, what is the value of the digit ${digit} in the ${placeName} place?`,
      answer: String(answerValue),
      choices: choices.length >= 3 ? choices : numberChoices(answerValue, 0, max, random),
      explanation: `The digit ${digit} is in the ${placeName} place, so its value is ${answerValue.toLocaleString()}.`,
    };
  });
}

/* -------------------------------------------------------------------- router */

/** Returns content for a developer game type, or null when it has no pack. */
export function generateContentPack(
  gameType: string,
  count: number,
  band: AgeBand,
  random: RandomFn,
): GeneratedItem[] | null {
  switch (gameType) {
    case "rhyme":
      return rhymeItems(count, band, random);
    case "spelling":
      return spellingItems(count, band, random);
    case "opposites":
      return oppositeItems(count, band, random);
    case "comprehension":
      return comprehensionItems(count, band, random);
    case "counting":
      return countingItems(count, band, random);
    case "compare":
      return compareItems(count, band, random);
    case "fractions":
      return fractionItems(count, band, random);
    case "money":
      return moneyItems(count, band, random);
    case "number-line":
      return numberLineItems(count, band, random);
    case "habitats":
      return habitatItems(count, band, random);
    case "living-nonliving":
      return livingItems(count, band, random);
    case "science-true-false":
      return scienceStatementItems(count, band, random);
    case "odd-one-out":
      return oddOneOutItems(count, band, random);
    case "analogy":
      return analogyItems(count, band, random);
    case "story-order":
      return storyOrderItems(count, band, random);
    case "boolean-logic":
      return booleanItems(count, band, random);
    case "bug-hunt":
      return bugHuntItems(count, band, random);
    case "command-sequence":
      return commandSequenceItems(count, band, random);
    case "beginning-sound":
      return beginningSoundItems(count, random);
    case "listen-pick":
      return listenPickItems(count, random);
    case "picture-word":
      return pictureWordItems(count, random);
    case "upper-lower":
      return upperLowerItems(count, random);
    case "letter-pop":
      return letterPopItems(count, random);
    case "phoneme-pop":
      return phonemePopItems(count, random);
    case "alphabet-memory":
      return alphabetMemoryItems(count, random);
    case "rhyme-blender":
      return rhymeBlenderItems(count, band, random);
    case "brain-puzzles":
      return brainPuzzleItems(count, band, random);
    case "word-builder":
      return wordBuilderItems(count, random);
    case "bubble-pop":
      return bubblePopItems(count, band, random);
    case "number-detective":
      return numberDetectiveItems(count, band, random);
    case "ten-frame":
      return tenFrameItems(count, band, random);
    case "science-quiz":
      return scienceQuizItems(count, band, random);
    case "vocab-match":
      return vocabItems(count, band, random);
    case "shape-sort":
      return shapeSortItems(count, band, random);
    case "place-value":
      return placeValueItems(count, band, random);
    default:
      return null;
  }
}
