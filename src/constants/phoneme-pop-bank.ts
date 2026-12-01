import { ALL_PHONEMES, INITIAL_BLENDS, type MouthShape } from "@/constants/phonemes";

export type PhonemeQuestionKind =
  | "Beginning Sound"
  | "Initial Blend"
  | "Ending Sound"
  | "Middle Vowel"
  | "IPA Sound Match"
  | "Rhyme Family";

export type PhonemePopQuestion = {
  id: string;
  kind: PhonemeQuestionKind;
  prompt: string;
  spokenPrompt: string;
  targetDisplay: string;
  ipa: string;
  exampleHint: string;
  mouthShape: MouthShape;
  answerText: string;
  distractors: readonly string[];
  color: string;
};

const BUBBLE_COLORS: readonly string[] = [
  "#FDE68A",
  "#FDBA74",
  "#A7F3D0",
  "#BFDBFE",
  "#C4B5FD",
  "#FBCFE8",
];

// 1) Beginning sound words (180 distinct words across consonants & digraphs)
const BEGINNING_SOUND_ITEMS: ReadonlyArray<[word: string, sound: string, ipa: string, mouth: MouthShape]> = [
  ["apple", "a", "/æ/", "open"], ["ant", "a", "/æ/", "open"], ["axe", "a", "/æ/", "open"], ["acorn", "a", "/eɪ/", "wide"], ["alligator", "a", "/æ/", "open"], ["anchor", "a", "/æ/", "open"],
  ["ball", "b", "/b/", "closed"], ["bat", "b", "/b/", "closed"], ["banana", "b", "/b/", "closed"], ["bed", "b", "/b/", "closed"], ["bee", "b", "/b/", "closed"], ["bell", "b", "/b/", "closed"], ["bird", "b", "/b/", "closed"], ["boat", "b", "/b/", "closed"], ["book", "b", "/b/", "closed"], ["bus", "b", "/b/", "closed"],
  ["cat", "c", "/k/", "open"], ["car", "c", "/k/", "open"], ["cake", "c", "/k/", "open"], ["camel", "c", "/k/", "open"], ["candle", "c", "/k/", "open"], ["canoe", "c", "/k/", "open"], ["carrot", "c", "/k/", "open"], ["coconut", "c", "/k/", "open"], ["corn", "c", "/k/", "open"], ["cup", "c", "/k/", "open"],
  ["dog", "d", "/d/", "teeth"], ["duck", "d", "/d/", "teeth"], ["drum", "d", "/d/", "teeth"], ["door", "d", "/d/", "teeth"], ["deer", "d", "/d/", "teeth"], ["desk", "d", "/d/", "teeth"], ["dice", "d", "/d/", "teeth"], ["dolphin", "d", "/d/", "teeth"], ["dove", "d", "/d/", "teeth"], ["daisy", "d", "/d/", "teeth"],
  ["egg", "e", "/e/", "wide"], ["elephant", "e", "/e/", "wide"], ["elbow", "e", "/e/", "wide"], ["engine", "e", "/e/", "wide"], ["envelope", "e", "/e/", "wide"], ["echo", "e", "/e/", "wide"],
  ["fish", "f", "/f/", "teeth"], ["fan", "f", "/f/", "teeth"], ["farm", "f", "/f/", "teeth"], ["feather", "f", "/f/", "teeth"], ["fire", "f", "/f/", "teeth"], ["flag", "f", "/f/", "teeth"], ["flower", "f", "/f/", "teeth"], ["foot", "f", "/f/", "teeth"], ["fork", "f", "/f/", "teeth"], ["fox", "f", "/f/", "teeth"],
  ["goat", "g", "/ɡ/", "open"], ["gate", "g", "/ɡ/", "open"], ["garden", "g", "/ɡ/", "open"], ["gift", "g", "/ɡ/", "open"], ["gold", "g", "/ɡ/", "open"], ["goose", "g", "/ɡ/", "open"], ["gorilla", "g", "/ɡ/", "open"], ["guitar", "g", "/ɡ/", "open"],
  ["hat", "h", "/h/", "open"], ["hen", "h", "/h/", "open"], ["hand", "h", "/h/", "open"], ["heart", "h", "/h/", "open"], ["hill", "h", "/h/", "open"], ["honey", "h", "/h/", "open"], ["horse", "h", "/h/", "open"], ["house", "h", "/h/", "open"],
  ["igloo", "i", "/ɪ/", "wide"], ["insect", "i", "/ɪ/", "wide"], ["ink", "i", "/ɪ/", "wide"], ["iguana", "i", "/ɪ/", "wide"], ["infant", "i", "/ɪ/", "wide"], ["iris", "i", "/aɪ/", "open"],
  ["jam", "j", "/dʒ/", "teeth"], ["jar", "j", "/dʒ/", "teeth"], ["jet", "j", "/dʒ/", "teeth"], ["juice", "j", "/dʒ/", "teeth"], ["jacket", "j", "/dʒ/", "teeth"], ["jug", "j", "/dʒ/", "teeth"], ["jungle", "j", "/dʒ/", "teeth"], ["joy", "j", "/dʒ/", "teeth"],
  ["kite", "k", "/k/", "open"], ["key", "k", "/k/", "open"], ["king", "k", "/k/", "open"], ["kettle", "k", "/k/", "open"], ["kitten", "k", "/k/", "open"], ["kente", "k", "/k/", "open"], ["koala", "k", "/k/", "open"], ["kayak", "k", "/k/", "open"],
  ["lion", "l", "/l/", "teeth"], ["leaf", "l", "/l/", "teeth"], ["lake", "l", "/l/", "teeth"], ["lamb", "l", "/l/", "teeth"], ["lamp", "l", "/l/", "teeth"], ["lemon", "l", "/l/", "teeth"], ["lizard", "l", "/l/", "teeth"], ["lock", "l", "/l/", "teeth"],
  ["mango", "m", "/m/", "closed"], ["map", "m", "/m/", "closed"], ["moon", "m", "/m/", "closed"], ["milk", "m", "/m/", "closed"], ["monkey", "m", "/m/", "closed"], ["mouse", "m", "/m/", "closed"], ["mountain", "m", "/m/", "closed"], ["mat", "m", "/m/", "closed"],
  ["nest", "n", "/n/", "teeth"], ["net", "n", "/n/", "teeth"], ["nose", "n", "/n/", "teeth"], ["nut", "n", "/n/", "teeth"], ["night", "n", "/n/", "teeth"], ["nurse", "n", "/n/", "teeth"], ["needle", "n", "/n/", "teeth"], ["notebook", "n", "/n/", "teeth"],
  ["orange", "o", "/ɒ/", "rounded"], ["octopus", "o", "/ɒ/", "rounded"], ["otter", "o", "/ɒ/", "rounded"], ["olive", "o", "/ɒ/", "rounded"], ["okra", "o", "/əʊ/", "rounded"], ["owl", "o", "/aʊ/", "open"],
  ["pen", "p", "/p/", "closed"], ["pig", "p", "/p/", "closed"], ["pot", "p", "/p/", "closed"], ["pear", "p", "/p/", "closed"], ["parrot", "p", "/p/", "closed"], ["pineapple", "p", "/p/", "closed"], ["pumpkin", "p", "/p/", "closed"], ["puzzle", "p", "/p/", "closed"],
  ["rabbit", "r", "/r/", "rounded"], ["rain", "r", "/r/", "rounded"], ["ring", "r", "/r/", "rounded"], ["river", "r", "/r/", "rounded"], ["rice", "r", "/r/", "rounded"], ["robot", "r", "/r/", "rounded"], ["rocket", "r", "/r/", "rounded"], ["rope", "r", "/r/", "rounded"],
  ["sun", "s", "/s/", "teeth"], ["sock", "s", "/s/", "teeth"], ["sand", "s", "/s/", "teeth"], ["seed", "s", "/s/", "teeth"], ["soap", "s", "/s/", "teeth"], ["school", "s", "/s/", "teeth"], ["snail", "s", "/s/", "teeth"], ["star", "s", "/s/", "teeth"],
  ["tree", "t", "/t/", "teeth"], ["ten", "t", "/t/", "teeth"], ["top", "t", "/t/", "teeth"], ["tent", "t", "/t/", "teeth"], ["tiger", "t", "/t/", "teeth"], ["turtle", "t", "/t/", "teeth"], ["tomato", "t", "/t/", "teeth"], ["table", "t", "/t/", "teeth"],
  ["van", "v", "/v/", "teeth"], ["vet", "v", "/v/", "teeth"], ["vase", "v", "/v/", "teeth"], ["vest", "v", "/v/", "teeth"], ["vine", "v", "/v/", "teeth"], ["violin", "v", "/v/", "teeth"],
  ["water", "w", "/w/", "rounded"], ["web", "w", "/w/", "rounded"], ["well", "w", "/w/", "rounded"], ["wheel", "w", "/w/", "rounded"], ["wind", "w", "/w/", "rounded"], ["window", "w", "/w/", "rounded"],
  ["yam", "y", "/j/", "wide"], ["yak", "y", "/j/", "wide"], ["yarn", "y", "/j/", "wide"], ["yellow", "y", "/j/", "wide"], ["yoyo", "y", "/j/", "wide"], ["yard", "y", "/j/", "wide"],
  ["zebra", "z", "/z/", "teeth"], ["zoo", "z", "/z/", "teeth"], ["zipper", "z", "/z/", "teeth"], ["zero", "z", "/z/", "teeth"],
  ["ship", "sh", "/ʃ/", "rounded"], ["shop", "sh", "/ʃ/", "rounded"], ["shell", "sh", "/ʃ/", "rounded"], ["sheep", "sh", "/ʃ/", "rounded"], ["shoe", "sh", "/ʃ/", "rounded"],
  ["chair", "ch", "/tʃ/", "teeth"], ["chin", "ch", "/tʃ/", "teeth"], ["cheese", "ch", "/tʃ/", "teeth"], ["chick", "ch", "/tʃ/", "teeth"], ["chest", "ch", "/tʃ/", "teeth"],
  ["thin", "th", "/θ/", "tongue"], ["thumb", "th", "/θ/", "tongue"], ["think", "th", "/θ/", "tongue"], ["three", "th", "/θ/", "tongue"], ["this", "th", "/ð/", "tongue"],
];

// 2) Ending sounds (100+ items)
const ENDING_SOUND_ITEMS: ReadonlyArray<[word: string, sound: string, ipa: string, mouth: MouthShape]> = [
  ["fish", "sh", "/ʃ/", "rounded"], ["dish", "sh", "/ʃ/", "rounded"], ["wish", "sh", "/ʃ/", "rounded"], ["brush", "sh", "/ʃ/", "rounded"], ["flash", "sh", "/ʃ/", "rounded"],
  ["rich", "ch", "/tʃ/", "teeth"], ["much", "ch", "/tʃ/", "teeth"], ["beach", "ch", "/tʃ/", "teeth"], ["bench", "ch", "/tʃ/", "teeth"], ["lunch", "ch", "/tʃ/", "teeth"],
  ["ring", "ng", "/ŋ/", "open"], ["song", "ng", "/ŋ/", "open"], ["king", "ng", "/ŋ/", "open"], ["wing", "ng", "/ŋ/", "open"], ["bell", "ll", "/l/", "teeth"],
  ["bath", "th", "/θ/", "tongue"], ["math", "th", "/θ/", "tongue"], ["path", "th", "/θ/", "tongue"], ["moth", "th", "/θ/", "tongue"], ["teeth", "th", "/θ/", "tongue"],
  ["cat", "t", "/t/", "teeth"], ["hat", "t", "/t/", "teeth"], ["bat", "t", "/t/", "teeth"], ["pot", "t", "/t/", "teeth"], ["net", "t", "/t/", "teeth"],
  ["dog", "g", "/ɡ/", "open"], ["frog", "g", "/ɡ/", "open"], ["bag", "g", "/ɡ/", "open"], ["pig", "g", "/ɡ/", "open"], ["hug", "g", "/ɡ/", "open"],
  ["cup", "p", "/p/", "closed"], ["map", "p", "/p/", "closed"], ["cap", "p", "/p/", "closed"], ["tap", "p", "/p/", "closed"], ["hop", "p", "/p/", "closed"],
  ["sun", "n", "/n/", "teeth"], ["pan", "n", "/n/", "teeth"], ["pen", "n", "/n/", "teeth"], ["hen", "n", "/n/", "teeth"], ["win", "n", "/n/", "teeth"],
  ["jam", "m", "/m/", "closed"], ["yam", "m", "/m/", "closed"], ["drum", "m", "/m/", "closed"], ["plum", "m", "/m/", "closed"], ["swim", "m", "/m/", "closed"],
  ["bed", "d", "/d/", "teeth"], ["red", "d", "/d/", "teeth"], ["mud", "d", "/d/", "teeth"], ["bird", "d", "/d/", "teeth"], ["seed", "d", "/d/", "teeth"],
  ["bus", "s", "/s/", "teeth"], ["yes", "s", "/s/", "teeth"], ["grass", "ss", "/s/", "teeth"], ["glass", "ss", "/s/", "teeth"], ["moss", "ss", "/s/", "teeth"],
  ["duck", "ck", "/k/", "open"], ["sock", "ck", "/k/", "open"], ["rock", "ck", "/k/", "open"], ["lock", "ck", "/k/", "open"], ["clock", "ck", "/k/", "open"],
  ["car", "ar", "/ɑː/", "open"], ["star", "ar", "/ɑː/", "open"], ["jar", "ar", "/ɑː/", "open"], ["far", "ar", "/ɑː/", "open"], ["bar", "ar", "/ɑː/", "open"],
  ["box", "x", "/ks/", "teeth"], ["fox", "x", "/ks/", "teeth"], ["six", "x", "/ks/", "teeth"], ["mix", "x", "/ks/", "teeth"], ["wax", "x", "/ks/", "teeth"],
  ["leaf", "f", "/f/", "teeth"], ["roof", "f", "/f/", "teeth"], ["calf", "f", "/f/", "teeth"], ["cliff", "ff", "/f/", "teeth"], ["puff", "ff", "/f/", "teeth"],
  ["web", "b", "/b/", "closed"], ["crab", "b", "/b/", "closed"], ["tub", "b", "/b/", "closed"], ["cub", "b", "/b/", "closed"], ["rib", "b", "/b/", "closed"],
  ["buzz", "zz", "/z/", "teeth"], ["fizz", "zz", "/z/", "teeth"], ["jazz", "zz", "/z/", "teeth"], ["quiz", "z", "/z/", "teeth"], ["whiz", "z", "/z/", "teeth"],
  ["cow", "ow", "/aʊ/", "open"], ["now", "ow", "/aʊ/", "open"], ["boy", "oy", "/ɔɪ/", "rounded"], ["toy", "oy", "/ɔɪ/", "rounded"], ["joy", "oy", "/ɔɪ/", "rounded"],
  ["day", "ay", "/eɪ/", "wide"], ["play", "ay", "/eɪ/", "wide"], ["tray", "ay", "/eɪ/", "wide"], ["may", "ay", "/eɪ/", "wide"], ["stay", "ay", "/eɪ/", "wide"],
  ["see", "ee", "/iː/", "wide"], ["tree", "ee", "/iː/", "wide"], ["bee", "ee", "/iː/", "wide"], ["free", "ee", "/iː/", "wide"], ["three", "ee", "/iː/", "wide"],
];

// 3) Middle vowel sounds (100+ items)
const MIDDLE_VOWEL_ITEMS: ReadonlyArray<[word: string, vowel: string, ipa: string, mouth: MouthShape]> = [
  ["cat", "a", "/æ/", "open"], ["bat", "a", "/æ/", "open"], ["map", "a", "/æ/", "open"], ["fan", "a", "/æ/", "open"], ["bag", "a", "/æ/", "open"], ["jam", "a", "/æ/", "open"], ["van", "a", "/æ/", "open"], ["hat", "a", "/æ/", "open"], ["pan", "a", "/æ/", "open"], ["clap", "a", "/æ/", "open"],
  ["bed", "e", "/e/", "wide"], ["pen", "e", "/e/", "wide"], ["hen", "e", "/e/", "wide"], ["net", "e", "/e/", "wide"], ["ten", "e", "/e/", "wide"], ["wet", "e", "/e/", "wide"], ["red", "e", "/e/", "wide"], ["web", "e", "/e/", "wide"], ["jet", "e", "/e/", "wide"], ["nest", "e", "/e/", "wide"],
  ["sit", "i", "/ɪ/", "wide"], ["pig", "i", "/ɪ/", "wide"], ["fish", "i", "/ɪ/", "wide"], ["win", "i", "/ɪ/", "wide"], ["lip", "i", "/ɪ/", "wide"], ["zip", "i", "/ɪ/", "wide"], ["pin", "i", "/ɪ/", "wide"], ["dig", "i", "/ɪ/", "wide"], ["swim", "i", "/ɪ/", "wide"], ["ship", "i", "/ɪ/", "wide"],
  ["hot", "o", "/ɒ/", "rounded"], ["pot", "o", "/ɒ/", "rounded"], ["dog", "o", "/ɒ/", "rounded"], ["sock", "o", "/ɒ/", "rounded"], ["frog", "o", "/ɒ/", "rounded"], ["box", "o", "/ɒ/", "rounded"], ["fox", "o", "/ɒ/", "rounded"], ["log", "o", "/ɒ/", "rounded"], ["rock", "o", "/ɒ/", "rounded"], ["top", "o", "/ɒ/", "rounded"],
  ["cup", "u", "/ʌ/", "open"], ["sun", "u", "/ʌ/", "open"], ["bus", "u", "/ʌ/", "open"], ["gum", "u", "/ʌ/", "open"], ["run", "u", "/ʌ/", "open"], ["drum", "u", "/ʌ/", "open"], ["duck", "u", "/ʌ/", "open"], ["mud", "u", "/ʌ/", "open"], ["nut", "u", "/ʌ/", "open"], ["hug", "u", "/ʌ/", "open"],
  ["cake", "a_e", "/eɪ/", "wide"], ["rain", "ai", "/eɪ/", "wide"], ["train", "ai", "/eɪ/", "wide"], ["lake", "a_e", "/eɪ/", "wide"], ["gate", "a_e", "/eɪ/", "wide"], ["snail", "ai", "/eɪ/", "wide"], ["sail", "ai", "/eɪ/", "wide"], ["vase", "a_e", "/eɪ/", "wide"],
  ["green", "ee", "/iː/", "wide"], ["seed", "ee", "/iː/", "wide"], ["feet", "ee", "/iː/", "wide"], ["sheep", "ee", "/iː/", "wide"], ["sleep", "ee", "/iː/", "wide"], ["leaf", "ea", "/iː/", "wide"], ["bean", "ea", "/iː/", "wide"], ["seal", "ea", "/iː/", "wide"],
  ["kite", "i_e", "/aɪ/", "open"], ["bike", "i_e", "/aɪ/", "open"], ["time", "i_e", "/aɪ/", "open"], ["lime", "i_e", "/aɪ/", "open"], ["vine", "i_e", "/aɪ/", "open"], ["rice", "i_e", "/aɪ/", "open"], ["hide", "i_e", "/aɪ/", "open"], ["slide", "i_e", "/aɪ/", "open"],
  ["home", "o_e", "/əʊ/", "rounded"], ["rope", "o_e", "/əʊ/", "rounded"], ["bone", "o_e", "/əʊ/", "rounded"], ["boat", "oa", "/əʊ/", "rounded"], ["goat", "oa", "/əʊ/", "rounded"], ["soap", "oa", "/əʊ/", "rounded"], ["coat", "oa", "/əʊ/", "rounded"], ["road", "oa", "/əʊ/", "rounded"],
  ["moon", "oo", "/uː/", "rounded"], ["food", "oo", "/uː/", "rounded"], ["spoon", "oo", "/uː/", "rounded"], ["boot", "oo", "/uː/", "rounded"], ["book", "oo", "/ʊ/", "rounded"], ["foot", "oo", "/ʊ/", "rounded"], ["wood", "oo", "/ʊ/", "rounded"], ["cook", "oo", "/ʊ/", "rounded"],
  ["corn", "or", "/ɔː/", "rounded"], ["horn", "or", "/ɔː/", "rounded"], ["fork", "or", "/ɔː/", "rounded"], ["bird", "ir", "/ɜː/", "wide"], ["shirt", "ir", "/ɜː/", "wide"], ["coin", "oi", "/ɔɪ/", "rounded"], ["soil", "oi", "/ɔɪ/", "rounded"], ["boil", "oi", "/ɔɪ/", "rounded"],
  ["park", "ar", "/ɑː/", "open"], ["farm", "ar", "/ɑː/", "open"], ["barn", "ar", "/ɑː/", "open"], ["shark", "ar", "/ɑː/", "open"],
];

// 4) Rhyme families (60 questions)
const RHYME_FAMILIES: ReadonlyArray<{ anchor: string; matches: readonly string[]; nonMatches: readonly string[]; ipa: string }> = [
  { anchor: "cat", matches: ["bat", "hat", "mat", "rat", "sat"], nonMatches: ["sun", "dog", "pen", "cup"], ipa: "/æt/" },
  { anchor: "pen", matches: ["hen", "ten", "men", "den", "wren"], nonMatches: ["cat", "fish", "boat", "moon"], ipa: "/en/" },
  { anchor: "pig", matches: ["dig", "big", "wig", "fig", "twig"], nonMatches: ["hat", "cup", "sun", "rose"], ipa: "/ɪɡ/" },
  { anchor: "hot", matches: ["pot", "dot", "cot", "knot", "lot"], nonMatches: ["bed", "tree", "jam", "kite"], ipa: "/ɒt/" },
  { anchor: "sun", matches: ["bun", "fun", "run", "spun", "stun"], nonMatches: ["fish", "frog", "cake", "drum"], ipa: "/ʌn/" },
  { anchor: "cake", matches: ["lake", "make", "bake", "rake", "snake"], nonMatches: ["pig", "pot", "bug", "ship"], ipa: "/eɪk/" },
  { anchor: "tree", matches: ["bee", "see", "free", "knee", "three"], nonMatches: ["hat", "dog", "box", "moon"], ipa: "/iː/" },
  { anchor: "kite", matches: ["bite", "light", "night", "bright", "white"], nonMatches: ["cup", "map", "frog", "pen"], ipa: "/aɪt/" },
  { anchor: "boat", matches: ["goat", "coat", "float", "throat", "note"], nonMatches: ["sun", "fish", "cat", "bird"], ipa: "/əʊt/" },
  { anchor: "moon", matches: ["spoon", "soon", "noon", "tune", "balloon"], nonMatches: ["hat", "red", "pig", "web"], ipa: "/uːn/" },
  { anchor: "ring", matches: ["king", "sing", "wing", "bring", "swing"], nonMatches: ["cat", "box", "cup", "leaf"], ipa: "/ɪŋ/" },
  { anchor: "star", matches: ["car", "jar", "far", "guitar", "bar"], nonMatches: ["pen", "dog", "fish", "kite"], ipa: "/ɑː/" },
];

const ALL_SOUNDS_POOL = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "r", "s", "t", "u", "v", "w", "y", "z", "sh", "ch", "th", "ng", "ee", "oo", "ar", "or", "ai", "oi", "ow", "ck"];
const ALL_BLENDS_POOL = INITIAL_BLENDS.map((b) => b.blend);

function pickDistractors(answer: string, pool: readonly string[], seedIndex: number, count = 4): string[] {
  const result: string[] = [];
  for (let offset = 1; offset < pool.length && result.length < count; offset++) {
    const candidate = pool[(seedIndex * 7 + offset * 3) % pool.length]!;
    if (candidate !== answer && !result.includes(candidate)) {
      result.push(candidate);
    }
  }
  return result;
}

function buildAllPhonemePopQuestions(): PhonemePopQuestion[] {
  const list: PhonemePopQuestion[] = [];
  let idx = 0;

  // 1. Beginning Sound (180+ questions)
  for (const [word, sound, ipa, mouth] of BEGINNING_SOUND_ITEMS) {
    list.push({
      id: `pp-beg-${idx++}`,
      kind: "Beginning Sound",
      prompt: `Pop the starting sound of "${word}"!`,
      spokenPrompt: `Pop the sound at the start of ${word}`,
      targetDisplay: word,
      ipa,
      exampleHint: `Starts like "${word}"`,
      mouthShape: mouth,
      answerText: sound,
      distractors: pickDistractors(sound, ALL_SOUNDS_POOL, idx),
      color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length]!,
    });
  }

  // 2. Initial Blends (28 * 2 = 56 questions)
  for (const blendEntry of INITIAL_BLENDS) {
    for (const ex of blendEntry.examples) {
      list.push({
        id: `pp-blend-${idx++}`,
        kind: "Initial Blend",
        prompt: `Pop the blend at the start of "${ex}"!`,
        spokenPrompt: `Pop the blend at the beginning of ${ex}`,
        targetDisplay: ex,
        ipa: `/${blendEntry.blend}/`,
        exampleHint: `Blend in "${ex}"`,
        mouthShape: "wide",
        answerText: blendEntry.blend,
        distractors: pickDistractors(blendEntry.blend, ALL_BLENDS_POOL, idx),
        color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length]!,
      });
    }
  }

  // 3. Ending Sounds (100 questions)
  for (const [word, sound, ipa, mouth] of ENDING_SOUND_ITEMS) {
    list.push({
      id: `pp-end-${idx++}`,
      kind: "Ending Sound",
      prompt: `Pop the ending sound of "${word}"!`,
      spokenPrompt: `Pop the sound at the end of ${word}`,
      targetDisplay: word,
      ipa,
      exampleHint: `Ends like "${word}"`,
      mouthShape: mouth,
      answerText: sound,
      distractors: pickDistractors(sound, ALL_SOUNDS_POOL, idx),
      color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length]!,
    });
  }

  // 4. Middle Vowels (100+ questions)
  const vowelPool = ["a", "e", "i", "o", "u", "a_e", "ai", "ee", "ea", "i_e", "o_e", "oa", "oo", "ar", "or", "ir", "oi"];
  for (const [word, vowel, ipa, mouth] of MIDDLE_VOWEL_ITEMS) {
    list.push({
      id: `pp-mid-${idx++}`,
      kind: "Middle Vowel",
      prompt: `Pop the middle vowel sound in "${word}"!`,
      spokenPrompt: `Pop the middle vowel sound in ${word}`,
      targetDisplay: word,
      ipa,
      exampleHint: `Middle sound in "${word}"`,
      mouthShape: mouth,
      answerText: vowel,
      distractors: pickDistractors(vowel, vowelPool, idx),
      color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length]!,
    });
  }

  // 5. IPA Sound-to-Grapheme Match (44 * 2 = 88 questions)
  for (const p of ALL_PHONEMES) {
    for (const ex of p.examples) {
      list.push({
        id: `pp-ipa-${idx++}`,
        kind: "IPA Sound Match",
        prompt: `Pop the sound ${p.ipa} as in "${ex}"!`,
        spokenPrompt: `Find the sound ${p.grapheme} as in ${ex}`,
        targetDisplay: p.ipa,
        ipa: p.ipa,
        exampleHint: `as in "${ex}"`,
        mouthShape: p.mouthShape,
        answerText: p.grapheme,
        distractors: pickDistractors(p.grapheme, ALL_SOUNDS_POOL, idx),
        color: p.color,
      });
    }
  }

  // 6. Rhyme Family Pop (12 * 5 = 60 questions)
  for (const family of RHYME_FAMILIES) {
    for (const matchWord of family.matches) {
      list.push({
        id: `pp-rhyme-${idx++}`,
        kind: "Rhyme Family",
        prompt: `Pop a word that rhymes with "${family.anchor}"!`,
        spokenPrompt: `Pop a word that rhymes with ${family.anchor}`,
        targetDisplay: family.anchor,
        ipa: family.ipa,
        exampleHint: `Rhymes with "${family.anchor}"`,
        mouthShape: "wide",
        answerText: matchWord,
        distractors: family.nonMatches,
        color: BUBBLE_COLORS[idx % BUBBLE_COLORS.length]!,
      });
    }
  }

  return list;
}

export const PHONEME_POP_QUESTIONS: readonly PhonemePopQuestion[] = buildAllPhonemePopQuestions();
export const TOTAL_PHONEME_POP_QUESTIONS = PHONEME_POP_QUESTIONS.length;
