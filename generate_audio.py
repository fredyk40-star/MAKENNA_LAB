import asyncio
import os
import time

import edge_tts

WORDS = [
    "Apple", "Ant", "Ball", "Banana", "Cat", "Car", "Dog", "Drum",
    "Elephant", "Egg", "Fish", "Frog", "Goat", "Grapes", "Hat", "House",
    "Igloo", "Insect", "Jar", "Juice", "Kite", "Key", "Lion", "Leaf",
    "Mango", "Moon", "Nest", "Net", "Orange", "Owl", "Pencil", "Pig",
    "Queen", "Quilt", "Rabbit", "Rainbow", "Sun", "Star", "Tree", "Tiger",
    "Umbrella", "Uniform", "Van", "Violin", "Water", "Whale",
    "Xylophone", "X-ray", "Yam", "Yo-yo", "Zebra", "Zipper",
    # KG Pronounce & Speak bank: single words and letter names. Keep this in
    # sync with HOSTED_AUDIO_WORDS in src/lib/kg/pronounce-speak.ts.
    "A", "B", "C", "G", "H", "I",
    "Rat", "Pen", "Big", "Mat", "Ten", "Hen",
    "The", "And", "Go", "You", "We",
]

# Clear, friendly voice (you can also use "en-GB-SoniaNeural" for British English)
VOICE = "en-GB-LibbyNeural"

OUTPUT_DIR = os.path.join("public", "audio")

MAX_ATTEMPTS = 4


async def save_word(word: str) -> None:
    filename = word.lower().replace("-", "") + ".mp3"
    filepath = os.path.join(OUTPUT_DIR, filename)
    if os.path.exists(filepath) and os.path.getsize(filepath) > 0:
        print(f"Skipped {filepath} (already exists)")
        return

    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            communicate = edge_tts.Communicate(word, VOICE, rate="-10%")
            await communicate.save(filepath)
            print(f"Saved {filepath}")
            return
        except Exception as exc:  # noqa: BLE001 - transient network/service errors
            if attempt == MAX_ATTEMPTS:
                print(f"FAILED {filepath}: {exc}")
                raise
            wait = 2 ** attempt
            print(f"Retrying {filepath} in {wait}s (attempt {attempt}/{MAX_ATTEMPTS}): {exc}")
            await asyncio.sleep(wait)


async def main() -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for word in WORDS:
        await save_word(word)
        # Be polite to the edge-tts service to avoid rate limiting.
        await asyncio.sleep(0.5)


if __name__ == "__main__":
    asyncio.run(main())
