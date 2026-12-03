export type LetterSticker = { word: string; sticker: string };
type StickerEntry = readonly [word: string, sticker: string];

const STICKERS: Record<string, readonly StickerEntry[]> = {
  A: [["apple", "🍎"], ["ant", "🐜"], ["airplane", "✈️"], ["alligator", "🐊"], ["anchor", "⚓"], ["acorn", "🌰"], ["arrow", "🏹"], ["astronaut", "👩‍🚀"], ["apricot", "🍑"], ["ax", "🪓"]],
  B: [["ball", "⚽"], ["bear", "🐻"], ["banana", "🍌"], ["boat", "⛵"], ["butterfly", "🦋"], ["book", "📚"], ["bird", "🐦"], ["balloon", "🎈"], ["bus", "🚌"], ["bell", "🔔"]],
  C: [["cat", "🐈"], ["car", "🚗"], ["cake", "🎂"], ["cow", "🐄"], ["cup", "☕"], ["cloud", "☁️"], ["crab", "🦀"], ["crown", "👑"], ["carrot", "🥕"], ["camera", "📷"]],
  D: [["dog", "🐕"], ["duck", "🦆"], ["drum", "🥁"], ["dolphin", "🐬"], ["donut", "🍩"], ["dinosaur", "🦕"], ["door", "🚪"], ["diamond", "💎"], ["daisy", "🌼"], ["dice", "🎲"]],
  E: [["egg", "🥚"], ["elephant", "🐘"], ["eagle", "🦅"], ["earth", "🌍"], ["ear", "👂"], ["elbow", "💪"], ["engine", "🚂"], ["eight", "8️⃣"], ["envelope", "✉️"], ["evergreen", "🌲"]],
  F: [["fish", "🐟"], ["frog", "🐸"], ["flower", "🌸"], ["fork", "🍴"], ["feather", "🪶"], ["fire", "🔥"], ["flag", "🚩"], ["fox", "🦊"], ["fan", "🪭"], ["football", "🏈"]],
  G: [["goat", "🐐"], ["grapes", "🍇"], ["guitar", "🎸"], ["gate", "🚪"], ["gift", "🎁"], ["giraffe", "🦒"], ["glasses", "👓"], ["grass", "🌱"], ["goose", "🪿"], ["garden", "🪴"]],
  H: [["hat", "🎩"], ["house", "🏠"], ["horse", "🐎"], ["heart", "❤️"], ["helicopter", "🚁"], ["honey", "🍯"], ["hammer", "🔨"], ["hippo", "🦛"], ["hand", "✋"], ["hamburger", "🍔"]],
  I: [["igloo", "🛖"], ["insect", "🐞"], ["ice cream", "🍦"], ["island", "🏝️"], ["inchworm", "🐛"], ["ink", "🖋️"], ["iron", "🧺"], ["ivy", "🌿"], ["iguanodon", "🦕"], ["instrument", "🎻"]],
  J: [["jug", "🏺"], ["jellyfish", "🪼"], ["juice", "🧃"], ["jacket", "🧥"], ["jet", "✈️"], ["jam", "🍓"], ["jeep", "🚙"], ["jar", "🫙"], ["jewel", "💎"], ["jigsaw", "🧩"]],
  K: [["kite", "🪁"], ["kangaroo", "🦘"], ["key", "🔑"], ["king", "🤴"], ["koala", "🐨"], ["kettle", "🫖"], ["kiwi", "🥝"], ["keyboard", "⌨️"], ["kitten", "🐈"], ["knee", "🦵"]],
  L: [["lion", "🦁"], ["lemon", "🍋"], ["leaf", "🍃"], ["lamp", "💡"], ["ladder", "🪜"], ["ladybug", "🐞"], ["lollipop", "🍭"], ["lamb", "🐑"], ["lock", "🔒"], ["lake", "🏞️"]],
  M: [["moon", "🌙"], ["monkey", "🐒"], ["mango", "🥭"], ["mountain", "⛰️"], ["mouse", "🐁"], ["milk", "🥛"], ["map", "🗺️"], ["mitten", "🧤"], ["mirror", "🪞"], ["magnet", "🧲"]],
  N: [["nest", "🪺"], ["nose", "👃"], ["net", "🥅"], ["noodles", "🍜"], ["notebook", "📓"], ["necklace", "📿"], ["night sky", "🌃"], ["nut", "🥜"], ["narwhal", "🐋"], ["newspaper", "📰"]],
  O: [["orange", "🍊"], ["octopus", "🐙"], ["owl", "🦉"], ["oven", "🫕"], ["onion", "🧅"], ["ostrich", "🪶"], ["ocean", "🌊"], ["olive", "🫒"], ["otter", "🦦"], ["orbit", "🪐"]],
  P: [["pig", "🐖"], ["pineapple", "🍍"], ["pencil", "✏️"], ["pizza", "🍕"], ["penguin", "🐧"], ["pumpkin", "🎃"], ["parrot", "🦜"], ["paint", "🎨"], ["plane", "🛩️"], ["panda", "🐼"]],
  Q: [["queen", "👸"], ["quilt", "🧵"], ["quail", "🐦"], ["quarter", "🪙"], ["question mark", "❓"], ["quokka", "🦘"], ["quartz", "💎"], ["quill", "🪶"], ["quince", "🍐"], ["quiet mouse", "🐭"]],
  R: [["rabbit", "🐇"], ["rainbow", "🌈"], ["ring", "💍"], ["robot", "🤖"], ["rose", "🌹"], ["rocket", "🚀"], ["ruler", "📏"], ["river", "🏞️"], ["raccoon", "🦝"], ["raincoat", "🧥"]],
  S: [["sun", "☀️"], ["snake", "🐍"], ["star", "⭐"], ["shoe", "👟"], ["spoon", "🥄"], ["strawberry", "🍓"], ["school", "🏫"], ["sheep", "🐑"], ["shell", "🐚"], ["swing", "🛝"]],
  T: [["tiger", "🐅"], ["turtle", "🐢"], ["tree", "🌳"], ["train", "🚂"], ["tomato", "🍅"], ["table", "🪑"], ["teddy bear", "🧸"], ["toothbrush", "🪥"], ["tent", "⛺"], ["trumpet", "🎺"]],
  U: [["umbrella", "☂️"], ["unicorn", "🦄"], ["up arrow", "⬆️"], ["uniform", "🥋"], ["ukulele", "🎸"], ["universe", "🌌"], ["underpass", "🚇"], ["utensils", "🍴"], ["U-turn sign", "↩️"], ["upstairs", "🪜"]],
  V: [["van", "🚐"], ["violin", "🎻"], ["vase", "🏺"], ["volcano", "🌋"], ["vegetables", "🥦"], ["vest", "🦺"], ["vulture", "🦅"], ["vacuum", "🧹"], ["village", "🏘️"], ["volleyball", "🏐"]],
  W: [["whale", "🐳"], ["watermelon", "🍉"], ["window", "🪟"], ["wagon", "🛒"], ["watch", "⌚"], ["worm", "🪱"], ["wolf", "🐺"], ["water", "💧"], ["windmill", "🌬️"], ["web", "🕸️"]],
  X: [["xylophone", "🎼"], ["x-ray", "🩻"], ["x-ray fish", "🐟"], ["xylophone keys", "🎹"], ["X marks the spot", "❌"], ["xenops bird", "🐦"], ["xenon light", "💡"], ["xigua melon", "🍉"], ["X-shaped toy", "❎"], ["xiphosura crab", "🦀"]],
  Y: [["yo-yo", "🪀"], ["yak", "🐂"], ["yarn", "🧶"], ["yacht", "🛥️"], ["yogurt", "🥣"], ["yam", "🍠"], ["yard", "🏡"], ["yawn", "🥱"], ["yellow bird", "🐤"], ["yellow taxi", "🚕"]],
  Z: [["zebra", "🦓"], ["zipper", "🤐"], ["zoo", "🦒"], ["zero", "0️⃣"], ["zigzag", "〰️"], ["zucchini", "🥒"], ["zeppelin", "🎈"], ["zinnia", "🌺"], ["zone", "🪧"], ["zoom", "🔎"]],
};

export function getLetterStickerExamples(
  uppercase: string,
  databaseExamples: readonly { word: string; imageUrl?: string | null; audioUrl?: string | null }[] = [],
): Array<LetterSticker & { imageUrl?: string | null; audioUrl?: string | null }> {
  const seen = new Set<string>();
  const combined = [
    ...databaseExamples.filter((example) =>
      example.word.trim().toLocaleLowerCase("en-GB").startsWith(uppercase.toLocaleLowerCase("en-GB")),
    ).map((example) => ({
      word: example.word,
      sticker: "⭐",
      imageUrl: example.imageUrl,
      audioUrl: example.audioUrl,
    })),
    ...(STICKERS[uppercase] ?? []).map(([word, sticker]) => ({
      word,
      sticker,
      imageUrl: null,
      audioUrl: null,
    })),
  ];

  return combined.filter((example) => {
    const key = example.word.trim().toLocaleLowerCase("en-GB");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 15);
}

export function getLetterStickerWord(uppercase: string, index = 0): string {
  const items = STICKERS[uppercase] ?? [];
  return items[index % items.length]?.[0] ?? `${uppercase} word`;
}
