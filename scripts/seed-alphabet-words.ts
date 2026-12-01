// Run with: npx tsx scripts/seed-alphabet-words.ts
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import { letters, letterExamples } from "../src/lib/db/schema/alphabet";

const WORDS_BY_LETTER: Record<string, Array<{ word: string; description: string; imageUrl: string; audioUrl: string }>> = {
  A: [
    { word: "Apple", description: "A crunchy fruit", imageUrl: "/images/apple.png", audioUrl: "/audio/apple.mp3" },
    { word: "Ant", description: "A tiny hardworking insect", imageUrl: "/images/ant.png", audioUrl: "/audio/ant.mp3" },
  ],
  B: [
    { word: "Ball", description: "A round toy you can bounce or throw", imageUrl: "/images/ball.png", audioUrl: "/audio/ball.mp3" },
    { word: "Banana", description: "A sweet yellow fruit", imageUrl: "/images/banana.png", audioUrl: "/audio/banana.mp3" },
  ],
  C: [
    { word: "Cat", description: "A furry pet that says meow", imageUrl: "/images/cat.png", audioUrl: "/audio/cat.mp3" },
    { word: "Car", description: "A vehicle with four wheels", imageUrl: "/images/car.png", audioUrl: "/audio/car.mp3" },
  ],
  D: [
    { word: "Dog", description: "A friendly pet that barks", imageUrl: "/images/dog.png", audioUrl: "/audio/dog.mp3" },
    { word: "Drum", description: "A musical instrument you hit with sticks", imageUrl: "/images/drum.png", audioUrl: "/audio/drum.mp3" },
  ],
  E: [
    { word: "Elephant", description: "A huge gray animal with a long trunk", imageUrl: "/images/elephant.png", audioUrl: "/audio/elephant.mp3" },
    { word: "Egg", description: "An oval food laid by hens", imageUrl: "/images/egg.png", audioUrl: "/audio/egg.mp3" },
  ],
  F: [
    { word: "Fish", description: "An animal that swims underwater", imageUrl: "/images/fish.png", audioUrl: "/audio/fish.mp3" },
    { word: "Frog", description: "A small green animal that hops", imageUrl: "/images/frog.png", audioUrl: "/audio/frog.mp3" },
  ],
  G: [
    { word: "Goat", description: "A farm animal with horns and a beard", imageUrl: "/images/goat.png", audioUrl: "/audio/goat.mp3" },
    { word: "Grapes", description: "Small sweet berries that grow in bunches", imageUrl: "/images/grapes.png", audioUrl: "/audio/grapes.mp3" },
  ],
  H: [
    { word: "Hat", description: "Something you wear on your head", imageUrl: "/images/hat.png", audioUrl: "/audio/hat.mp3" },
    { word: "House", description: "A building where people live", imageUrl: "/images/house.png", audioUrl: "/audio/house.mp3" },
  ],
  I: [
    { word: "Igloo", description: "A dome-shaped house made of snow blocks", imageUrl: "/images/igloo.png", audioUrl: "/audio/igloo.mp3" },
    { word: "Insect", description: "A tiny creature with six legs", imageUrl: "/images/insect.png", audioUrl: "/audio/insect.mp3" },
  ],
  J: [
    { word: "Jar", description: "A glass container with a lid", imageUrl: "/images/jar.png", audioUrl: "/audio/jar.mp3" },
    { word: "Juice", description: "A sweet drink made from fruit", imageUrl: "/images/juice.png", audioUrl: "/audio/juice.mp3" },
  ],
  K: [
    { word: "Kite", description: "A colorful toy that flies in the wind", imageUrl: "/images/kite.png", audioUrl: "/audio/kite.mp3" },
    { word: "Key", description: "A small metal tool used to unlock doors", imageUrl: "/images/key.png", audioUrl: "/audio/key.mp3" },
  ],
  L: [
    { word: "Lion", description: "A big wild cat with a golden mane", imageUrl: "/images/lion.png", audioUrl: "/audio/lion.mp3" },
    { word: "Leaf", description: "A flat green part of a plant or tree", imageUrl: "/images/leaf.png", audioUrl: "/audio/leaf.mp3" },
  ],
  M: [
    { word: "Mango", description: "A juicy sweet tropical fruit", imageUrl: "/images/mango.png", audioUrl: "/audio/mango.mp3" },
    { word: "Moon", description: "The bright circle seen in the night sky", imageUrl: "/images/moon.png", audioUrl: "/audio/moon.mp3" },
  ],
  N: [
    { word: "Nest", description: "A cozy home built by birds", imageUrl: "/images/nest.png", audioUrl: "/audio/nest.mp3" },
    { word: "Net", description: "Woven mesh used to catch fish or butterflies", imageUrl: "/images/net.png", audioUrl: "/audio/net.mp3" },
  ],
  O: [
    { word: "Orange", description: "A round citrus fruit with a bright peel", imageUrl: "/images/orange.png", audioUrl: "/audio/orange.mp3" },
    { word: "Owl", description: "A night bird with big round eyes", imageUrl: "/images/owl.png", audioUrl: "/audio/owl.mp3" },
  ],
  P: [
    { word: "Pencil", description: "A wooden tool used for writing and drawing", imageUrl: "/images/pencil.png", audioUrl: "/audio/pencil.mp3" },
    { word: "Pig", description: "A pink farm animal with a curly tail", imageUrl: "/images/pig.png", audioUrl: "/audio/pig.mp3" },
  ],
  Q: [
    { word: "Queen", description: "A royal ruler who wears a crown", imageUrl: "/images/queen.png", audioUrl: "/audio/queen.mp3" },
    { word: "Quilt", description: "A warm blanket stitched from colorful fabric", imageUrl: "/images/quilt.png", audioUrl: "/audio/quilt.mp3" },
  ],
  R: [
    { word: "Rabbit", description: "A soft furry animal with long ears", imageUrl: "/images/rabbit.png", audioUrl: "/audio/rabbit.mp3" },
    { word: "Rainbow", description: "An arch of bright colors in the sky after rain", imageUrl: "/images/rainbow.png", audioUrl: "/audio/rainbow.mp3" },
  ],
  S: [
    { word: "Sun", description: "The bright star that warms the Earth", imageUrl: "/images/sun.png", audioUrl: "/audio/sun.mp3" },
    { word: "Star", description: "A tiny twinkling light in the night sky", imageUrl: "/images/star.png", audioUrl: "/audio/star.mp3" },
  ],
  T: [
    { word: "Tree", description: "A tall plant with a wooden trunk and branches", imageUrl: "/images/tree.png", audioUrl: "/audio/tree.mp3" },
    { word: "Tiger", description: "A big wild cat with orange and black stripes", imageUrl: "/images/tiger.png", audioUrl: "/audio/tiger.mp3" },
  ],
  U: [
    { word: "Umbrella", description: "A folding cover that keeps you dry in the rain", imageUrl: "/images/umbrella.png", audioUrl: "/audio/umbrella.mp3" },
    { word: "Uniform", description: "Matching clothes worn for school or a team", imageUrl: "/images/uniform.png", audioUrl: "/audio/uniform.mp3" },
  ],
  V: [
    { word: "Van", description: "A large vehicle that carries people or boxes", imageUrl: "/images/van.png", audioUrl: "/audio/van.mp3" },
    { word: "Violin", description: "A wooden string instrument played with a bow", imageUrl: "/images/violin.png", audioUrl: "/audio/violin.mp3" },
  ],
  W: [
    { word: "Water", description: "Clear liquid we drink every day", imageUrl: "/images/water.png", audioUrl: "/audio/water.mp3" },
    { word: "Whale", description: "A giant ocean animal that breathes through a blowhole", imageUrl: "/images/whale.png", audioUrl: "/audio/whale.mp3" },
  ],
  X: [
    { word: "Xylophone", description: "A musical instrument with colorful bars you tap", imageUrl: "/images/xylophone.png", audioUrl: "/audio/xylophone.mp3" },
    { word: "X-ray", description: "A special picture that shows bones inside the body", imageUrl: "/images/xray.png", audioUrl: "/audio/xray.mp3" },
  ],
  Y: [
    { word: "Yam", description: "A starchy root vegetable cooked for meals", imageUrl: "/images/yam.png", audioUrl: "/audio/yam.mp3" },
    { word: "Yo-yo", description: "A round toy on a string that goes up and down", imageUrl: "/images/yoyo.png", audioUrl: "/audio/yoyo.mp3" },
  ],
  Z: [
    { word: "Zebra", description: "A wild horse-like animal with black and white stripes", imageUrl: "/images/zebra.png", audioUrl: "/audio/zebra.mp3" },
    { word: "Zipper", description: "A fastener with interlocking teeth on clothes and bags", imageUrl: "/images/zipper.png", audioUrl: "/audio/zipper.mp3" },
  ],
};

async function main() {
  const allLetters = await db.select().from(letters);
  let inserted = 0;
  let updated = 0;

  for (const letter of allLetters) {
    const key = letter.uppercase.toUpperCase();
    const examples = WORDS_BY_LETTER[key] ?? [];
    for (const item of examples) {
      const [existing] = await db
        .select({ id: letterExamples.id })
        .from(letterExamples)
        .where(and(eq(letterExamples.letterId, letter.id), eq(letterExamples.word, item.word)))
        .limit(1);

      if (existing) {
        await db
          .update(letterExamples)
          .set({
            description: item.description,
            imageUrl: item.imageUrl,
            audioUrl: item.audioUrl,
          })
          .where(eq(letterExamples.id, existing.id));
        updated++;
        continue;
      }

      await db.insert(letterExamples).values({
        letterId: letter.id,
        word: item.word,
        description: item.description,
        imageUrl: item.imageUrl,
        audioUrl: item.audioUrl,
      });
      inserted++;
    }
  }

  console.log(
    `Updated ${updated} and inserted ${inserted} example words across ${allLetters.length} letters.`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});